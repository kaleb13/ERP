<!--
  HALETA ERP DETAIL PAGE — ARCHETYPE 1: TWO-COLUMN SPLIT WORKFLOW DETAIL
  Schema: ProcurementPolicyException (procurement-v4.sql #6, cross-cutting with #4 PRs).
-->
<script setup lang="ts">
import { ref, computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ExternalLink } from 'lucide-vue-next';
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
import { useToast } from '../../composables/useToast';
import { formatDisplayDate } from '../../utils/dateFormat';
import {
  policyExceptionsStore,
  type PolicyExceptionStatus,
  getExceptionTypeLabel,
  getExceptionTypeColor,
  getExceptionStatusLabel,
  getExceptionStatusColor
} from './policyExceptionData';
import {
  getBudgetLineLabel,
  getSuggestedSupplierLabel,
  getEntityLabel,
  formatMoney
} from './purchaseRequisitionData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const pexId = computed(() => Number(route.params.id));
const record = computed(() =>
  policyExceptionsStore.value.find((r) => r.id === pexId.value)
);
const status = computed<PolicyExceptionStatus>(
  () => record.value?.policy_exception_status_lookup_value_id ?? 'draft'
);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Policy Exceptions', to: '/procurement/policy-exceptions' },
  { label: record.value ? record.value.exception_number : 'Exception Detail' }
]);

const varianceDelta = computed(() => {
  if (!record.value || record.value.requested_amount === null || record.value.available_amount === null) {
    return null;
  }
  return record.value.requested_amount - record.value.available_amount;
});

// ─── Rail & Decision State ───────────────────────────────────────────────────
const isRailCollapsed = ref(false);

const stripHtml = (val: string | null | undefined) =>
  (val || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
const resolution = ref('');
const remark = ref('');
const decisionErrors = ref<{ resolution?: string; remark?: string }>({});

const exceptionResolutionOptions = [
  { value: 'approved', label: 'Approve Policy Exception' },
  { value: 'rejected', label: 'Reject Policy Exception' }
];

const canDecide = computed(() => status.value === 'submitted');

const submitDecision = () => {
  if (!record.value) return;
  const errs: typeof decisionErrors.value = {};
  if (!resolution.value) errs.resolution = 'Resolution is required.';
  if (resolution.value === 'rejected' && !remark.value.trim()) {
    errs.remark = 'A remark is required when rejecting.';
  }
  decisionErrors.value = errs;
  if (Object.keys(errs).length > 0) {
    toast.error('Please complete the decision fields.');
    return;
  }
  const now = new Date();
  const timestamp = `${now.toISOString().split('T')[0]} ${now.toTimeString().slice(0, 5)}`;
  record.value.policy_exception_status_lookup_value_id = resolution.value as PolicyExceptionStatus;
  record.value.decision_note = remark.value.trim();
  if (resolution.value === 'approved') {
    record.value.approved_at = timestamp;
  }
  toast.success(
    `${record.value.exception_number} updated to ${getExceptionStatusLabel(record.value.policy_exception_status_lookup_value_id)}.`
  );
  resolution.value = '';
  remark.value = '';
  decisionErrors.value = {};
};

const railStatusSummary = computed<ApprovalStatusSummary | null>(() => {
  const rec = record.value;
  if (!rec || canDecide.value) return null;

  if (status.value === 'approved') {
    return {
      variant: 'approved',
      sectionTitle: 'Policy Exception Approved',
      sectionDescription: 'Authorized waiver recorded; the linked procurement document may now proceed.',
      sealHeading: 'Waiver Approved',
      sealMeta: rec.approved_at ? `Approved ${formatDisplayDate(rec.approved_at.slice(0, 10))}` : undefined,
      signatoryName: 'Yonas Alemu',
      signatoryRole: 'Finance & Procurement Authority',
      quote: rec.decision_note || undefined
    };
  }
  if (status.value === 'rejected' || status.value === 'expired' || status.value === 'cancelled') {
    return {
      variant: 'rejected',
      sectionTitle: `Policy Exception ${getExceptionStatusLabel(status.value)}`,
      sectionDescription: 'Standard policy threshold remains enforced for the linked document.',
      sealHeading: getExceptionStatusLabel(status.value),
      signatoryName: 'Yonas Alemu',
      signatoryRole: 'Finance & Procurement Authority',
      quote: rec.decision_note || undefined
    };
  }
  return {
    variant: 'waiting',
    sectionTitle: 'Approver Decision',
    sectionDescription: 'Submit this draft exception request for governance review.',
    sealHeading: getExceptionStatusLabel(status.value)
  };
});

const approvalSteps = computed<ApprovalWorkflowStep[]>(() => {
  const rec = record.value;
  const s = status.value;
  return [
    {
      id: 'submit',
      title: 'Exception Request Submitted',
      subtitle: rec ? `${rec.requester_name} (${rec.requester_role})` : 'Requester',
      timestamp: rec?.submitted_at ? formatDisplayDate(rec.submitted_at.slice(0, 10)) : 'Pending',
      state: s === 'draft' ? 'active' : 'done'
    },
    {
      id: 'review',
      title: 'Finance & Procurement Authority',
      subtitle:
        s === 'approved'
          ? 'Approved by Yonas Alemu'
          : s === 'rejected'
            ? 'Declined by Yonas Alemu'
            : s === 'cancelled'
              ? 'Request cancelled'
              : s === 'expired'
                ? 'Waiver expired'
                : 'Awaiting waiver decision',
      timestamp: rec?.approved_at ? formatDisplayDate(rec.approved_at.slice(0, 10)) : undefined,
      remarks: rec?.decision_note || undefined,
      state:
        s === 'approved'
          ? 'done'
          : s === 'rejected' || s === 'expired' || s === 'cancelled'
            ? 'error'
            : s === 'draft'
              ? 'queued'
              : 'active'
    }
  ];
});
</script>

<template>
  <div class="detail-page">
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
      <template v-if="record" #badge>
        <BaseBadge :color="getExceptionStatusColor(status)" size="sm">
          {{ getExceptionStatusLabel(status) }}
        </BaseBadge>
      </template>
    </AppBreadcrumb>

    <div v-if="!record" class="detail-card empty-detail-card">
      <p class="empty-title">Policy exception not found</p>
      <p class="empty-sub">The requested policy exception does not exist in the current store.</p>
    </div>

    <div v-else class="detail-layout" :class="{ 'rail-collapsed': isRailCollapsed }">
      <div class="dossier-column">
        <!-- Card 1: Hero Card -->
        <div class="detail-card hero-card">
          <div class="hero-left">
            <BaseAvatar
              :src="record.requester_avatar"
              :name="record.requester_name"
              :placeholder="!record.requester_avatar"
              size="lg"
              bordered
            />
            <div class="hero-identity">
              <h2 class="hero-title">{{ record.source_document_title }}</h2>
              <span class="hero-meta">
                {{ record.exception_number }} · {{ record.requester_name }} · {{ getEntityLabel(record.entity_id) }}
              </span>
            </div>
          </div>

          <div class="hero-right">
            <div class="hero-badges">
              <BaseBadge :color="getExceptionTypeColor(record.exception_type_lookup_value_id)" size="sm">
                {{ getExceptionTypeLabel(record.exception_type_lookup_value_id) }}
              </BaseBadge>
            </div>
            <div class="hero-meta-grid">
              <div class="meta-pair">
                <span class="meta-label">Source Document</span>
                <span class="meta-value">{{ record.source_document_number }}</span>
              </div>
              <div class="meta-pair">
                <span class="meta-label">Scope</span>
                <span class="meta-value">
                  {{ record.expires_at ? `Until ${formatDisplayDate(record.expires_at)}` : 'This document only' }}
                </span>
              </div>
            </div>
          </div>
        </div>

        <!-- Priority #1: Departure Justification Card (Variance notice nested inside card, never on canvas) -->
        <div class="detail-card blueprint-card">
          <div class="blueprint-header-row">
            <div class="card-heading">
              <h3 class="card-title">Departure Justification</h3>
              <p class="card-subtitle">Written business rationale for waiving standard procurement policy.</p>
            </div>
            <AppButton
              v-if="!(varianceDelta !== null && varianceDelta > 0) && (record.purchase_requisition_id || record.rfq_id)"
              variant="secondary-gray"
              size="sm"
              @click="
                record.purchase_requisition_id
                  ? router.push(`/procurement/requisitions/${record.purchase_requisition_id}`)
                  : router.push(`/procurement/rfqs/${record.rfq_id}`)
              "
            >
              Open {{ record.source_document_number }}
              <template #icon-right><ExternalLink :size="14" /></template>
            </AppButton>
          </div>

          <BaseAlert
            v-if="varianceDelta !== null && varianceDelta > 0"
            type="subtle"
            status="info"
            title="Budget / Threshold Variance"
          >
            <template #title-badge>
              <BaseBadge color="blue" size="sm">
                +<MoneyValue :value="formatMoney(varianceDelta, record.currency_id)" />
              </BaseBadge>
            </template>
            Requested amount exceeds available limit by
            <strong><MoneyValue :value="formatMoney(varianceDelta, record.currency_id)" /></strong>.
            <template v-if="record.purchase_requisition_id || record.rfq_id" #button>
              <AppButton
                variant="secondary-gray"
                size="sm"
                @click="
                  record.purchase_requisition_id
                    ? router.push(`/procurement/requisitions/${record.purchase_requisition_id}`)
                    : router.push(`/procurement/rfqs/${record.rfq_id}`)
                "
              >
                Open {{ record.source_document_number }}
                <template #icon-right><ExternalLink :size="14" /></template>
              </AppButton>
            </template>
          </BaseAlert>

          <p class="detail-description">
            {{ stripHtml(record.justification) || 'No justification documented.' }}
          </p>
        </div>

        <!-- Secondary (Collapsed): Policy & Financial Reference -->
        <BaseCollapsible title="Exception Overview & Budget Reference" :default-open="false" radius="lg">
          <div class="detail-grid-3">
            <div class="detail-field">
              <span class="detail-label">Requested Amount</span>
              <span class="detail-value">
                <MoneyValue :value="record.requested_amount !== null ? formatMoney(record.requested_amount, record.currency_id) : '—'" />
              </span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Available / Allowed Limit</span>
              <span class="detail-value">
                <MoneyValue :value="record.available_amount !== null ? formatMoney(record.available_amount, record.currency_id) : '—'" />
              </span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Linked Source Document</span>
              <span class="detail-value detail-value-accent">{{ record.source_document_number }}</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Budget Line</span>
              <span class="detail-value">{{ getBudgetLineLabel(record.budget_line_id) }}</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Supplier</span>
              <span class="detail-value">{{ getSuggestedSupplierLabel(record.supplier_id) }}</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Reusable Until</span>
              <span class="detail-value">
                {{ record.expires_at ? formatDisplayDate(record.expires_at) : 'Single document only' }}
              </span>
            </div>
          </div>
        </BaseCollapsible>
      </div>

      <!-- RIGHT APPROVAL WORKFLOW RAIL -->
      <ApprovalWorkflowRail
        v-model:collapsed="isRailCollapsed"
        v-model:resolution="resolution"
        v-model:remark="remark"
        :canDecide="canDecide"
        decisionTitle="Approver Decision"
        decisionDescription="You are authorized to review and sign off on this policy exception request. Provide a remark if returning or rejecting."
        :resolutionOptions="exceptionResolutionOptions"
        resolutionPlaceholder="Select Resolution"
        :resolutionError="decisionErrors.resolution"
        :remarkError="decisionErrors.remark"
        :statusSummary="railStatusSummary"
        stepsTitle="Waiver Approval Steps"
        stepsSubtitle="Governance sign-off trail for this policy departure."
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

/* Hero Card */
.hero-card {
  padding: 16px 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  flex-wrap: wrap;
}

.hero-left {
  display: flex;
  align-items: center;
  gap: 16px;
}

.hero-identity {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.hero-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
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
}

.hero-meta-grid {
  display: flex;
  gap: 24px;
}

.meta-pair {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.meta-label {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.meta-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

/* Blueprint Card */
.blueprint-card {
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.blueprint-header-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.card-heading {
  display: flex;
  flex-direction: column;
  gap: 2px;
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
  gap: 20px 24px;
}

.detail-field {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
}

.detail-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.detail-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.detail-value-accent {
  color: var(--alias-color-text-brand-primary, #0b529c);
  font-weight: 600;
}

.delta-banner {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 12px 16px;
  background-color: var(--alias-color-background-brand-blue-surface, #f1f7fe);
  border: 1px solid var(--alias-color-border-brand-subtle, #bddbfa);
  border-radius: 12px;
}

.delta-icon {
  color: var(--alias-color-text-brand-primary, #0b529c);
  margin-top: 2px;
  flex-shrink: 0;
}

.delta-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.delta-text {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
}

/* Collapsible Accordion Card */
.accordion-card {
  overflow: hidden;
}

.card-accordion-header {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 4px;
  padding: 16px 24px;
  cursor: pointer;
  user-select: none;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  transition: background-color 0.15s ease;
}

.card-accordion-header.is-collapsed {
  border-bottom: none;
}

.card-accordion-header:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.card-accordion-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.header-chevron {
  color: var(--alias-color-text-tertiary, #737373);
  flex-shrink: 0;
}

.card-accordion-body {
  padding: 20px 24px 24px;
}

.detail-description {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 1.6;
  color: var(--alias-color-text-secondary, #404040);
}

@media (max-width: 1100px) {
  .detail-layout,
  .detail-layout.rail-collapsed {
    grid-template-columns: 1fr;
  }
  .detail-grid-3 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .detail-grid-3 {
    grid-template-columns: 1fr;
  }
}
</style>
