<!--
  HALETA ERP DETAIL PAGE — OPERATIONAL WORKSPACE WITH RFQ-STYLE INLINE STEPPER
  Schema: SupplierImprovementAction (Designer 1 - Procurement-v4.sql #11).
  Uses authoritative <BaseStepper variant="inline" /> inside a dedicated Stepper Card
  with divider + centered stage action button(s), matching RfqDetail.vue (Figma 11558:84605).
-->
<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  ArrowRight,
  RotateCcw,
  AlertTriangle,
  X,
  Copy,
  Filter,
  MoreVertical,
  ExternalLink
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseAvatar from '../../components/common/ui/BaseAvatar.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import BaseStepper, { type BaseStepperItem } from '../../components/common/workflow/BaseStepper.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import { useToast } from '../../composables/useToast';
import { formatDisplayDate } from '../../utils/dateFormat';
import { getSupplierLogoUrl } from './supplierData';
import { getEntityLabel } from './purchaseRequisitionData';
import {
  performanceActivityLogsStore,
  type ImprovementActionStatus,
  getImprovementActionById,
  getScorecardById,
  getImprovementTypeLabel,
  getImprovementTypeColor,
  getImprovementStatusLabel,
  getImprovementStatusColor,
  getPerformanceSupplierLabel,
  getPerformanceEmployeeLabel
} from './supplierPerformanceData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const actionId = computed(() => Number(route.params.id));
const actionItem = computed(() => getImprovementActionById(actionId.value));
const linkedScorecard = computed(() =>
  actionItem.value?.supplier_scorecard_id ? getScorecardById(actionItem.value.supplier_scorecard_id) : null
);
const status = computed<ImprovementActionStatus>(
  () => actionItem.value?.improvement_action_status_lookup_value_id ?? 'open'
);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Improvement Actions', to: '/procurement/improvement-actions' },
  { label: actionItem.value ? actionItem.value.code : 'Action Detail' }
]);

const stripHtml = (val: string | null | undefined) =>
  (val || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const todayIso = () => new Date().toISOString().split('T')[0];

// ─── 4-Stage Operational Stepper (Matches RfqDetail BaseStepper inline card) ─
type StageId = 'raised' | 'remediation' | 'verification' | 'effectiveness';
const stageOrder: StageId[] = ['raised', 'remediation', 'verification', 'effectiveness'];

const liveStageId = computed<StageId>(() => {
  const item = actionItem.value;
  if (!item) return 'remediation';
  if (status.value === 'verified') return 'effectiveness';
  if (status.value === 'completed') return 'verification';
  return 'remediation';
});

const liveStageIndex = computed(() => stageOrder.indexOf(liveStageId.value));
const inspectedStage = ref<StageId>('remediation');

watch(
  [actionId, liveStageId],
  () => {
    inspectedStage.value = liveStageId.value;
  },
  { immediate: true }
);

const isInspectingPreviousStage = computed(
  () => stageOrder.indexOf(inspectedStage.value) < liveStageIndex.value
);

const isTerminal = computed(() => {
  const item = actionItem.value;
  if (!item) return false;
  return (
    status.value === 'cancelled' ||
    (status.value === 'verified' && Boolean(item.effectiveness_verified_at))
  );
});

const interactiveSteps = computed<BaseStepperItem<StageId>[]>(() => {
  const item = actionItem.value;
  const s = status.value;
  const idx = liveStageIndex.value;
  const isErrorState = s === 'escalated' || s === 'cancelled';

  const stateAt = (stepIdx: number): BaseStepperItem<StageId>['state'] => {
    if (s === 'cancelled') return stepIdx === 0 ? 'done' : stepIdx === idx ? 'error' : 'queued';
    if (s === 'escalated' && stepIdx === idx) return 'error';
    if (stepIdx === 3 && s === 'verified' && item?.effectiveness_verified_at) return 'done';
    if (idx > stepIdx) return 'done';
    if (idx === stepIdx) return 'active';
    return 'queued';
  };

  return [
    {
      id: 'raised',
      label: 'Action Raised',
      state: stateAt(0)
    },
    {
      id: 'remediation',
      label: 'Supplier Remediation',
      state: stateAt(1)
    },
    {
      id: 'verification',
      label: 'Completion Verification',
      state: stateAt(2),
      tooltip:
        stateAt(2) === 'queued'
          ? isErrorState
            ? 'Resolve current exception state first'
            : 'Supplier must complete remediation first'
          : undefined
    },
    {
      id: 'effectiveness',
      label: 'Effectiveness Confirmed',
      state: stateAt(3),
      tooltip:
        stateAt(3) === 'queued'
          ? isErrorState
            ? 'Resolve current exception state first'
            : 'Verify completion before confirming effectiveness'
          : undefined
    }
  ];
});

const inspectedStageIndex = computed(() => stageOrder.indexOf(inspectedStage.value) + 1);
const inspectedStageMeta = computed(() => {
  const item = actionItem.value;
  switch (inspectedStage.value) {
    case 'raised':
      return {
        title: 'Finding & Assignment Scope',
        subtitle: linkedScorecard.value
          ? `Raised from scorecard ${linkedScorecard.value.scorecard_number} and assigned to ${getPerformanceSupplierLabel(item?.supplier_id ?? '')}.`
          : 'Documented non-conformance and mandatory corrective instructions sent to the supplier.'
      };
    case 'remediation':
      return {
        title: 'Supplier Remediation Work',
        subtitle: item?.completed_at
          ? `Supplier reported completion on ${formatDisplayDate(item.completed_at)}.`
          : status.value === 'in_progress'
            ? 'Supplier has started remediation in the Supplier Portal and has until the due date to submit completion.'
            : 'Awaiting supplier acknowledgement and remediation in the Supplier Portal.'
      };
    case 'verification':
      return {
        title: 'Procurement Verification Check',
        subtitle: item?.verified_at
          ? `Verified on ${formatDisplayDate(item.verified_at)}.`
          : 'Inspect delivery/quality evidence submitted by the supplier before closing completion.'
      };
    case 'effectiveness':
      return {
        title: 'Lasting Effectiveness Confirmation',
        subtitle: item?.effectiveness_verified_at
          ? `Effectiveness confirmed on ${formatDisplayDate(item.effectiveness_verified_at)}.`
          : 'Confirm over subsequent deliveries that the root cause stayed resolved.'
      };
  }
});

// ─── Stage Transition Modal ───────────────────────────────────────────────────
type TransitionMode = 'complete' | 'verify' | 'effectiveness' | 'return' | 'escalate' | 'cancel';
const showTransitionModal = ref(false);
const transitionMode = ref<TransitionMode>('verify');
const transitionNote = ref('');
const transitionDate = ref(todayIso());
const transitionError = ref('');

const openTransitionModal = (mode: TransitionMode) => {
  transitionMode.value = mode;
  transitionNote.value = '';
  transitionDate.value = todayIso();
  transitionError.value = '';
  showTransitionModal.value = true;
};

const transitionModalTitle = computed(() => {
  switch (transitionMode.value) {
    case 'complete':
      return 'Record Supplier Completion';
    case 'verify':
      return 'Verify Remediation Completion';
    case 'effectiveness':
      return 'Confirm Lasting Effectiveness';
    case 'return':
      return 'Return to Supplier';
    case 'escalate':
      return 'Escalate Improvement Action';
    case 'cancel':
      return 'Cancel Improvement Action';
  }
});

const transitionNoteLabel = computed(() => {
  switch (transitionMode.value) {
    case 'complete':
      return 'Remediation Summary / Evidence Note';
    case 'verify':
      return 'Verification Check Findings';
    case 'effectiveness':
      return 'Post-Fix Effectiveness Note';
    case 'return':
      return 'Reason for Returning to Supplier';
    case 'escalate':
      return 'Escalation Reason';
    case 'cancel':
      return 'Cancellation Reason';
  }
});

const transitionSaveLabel = computed(() => {
  switch (transitionMode.value) {
    case 'complete':
      return 'Record Completion';
    case 'verify':
      return 'Verify Completion';
    case 'effectiveness':
      return 'Confirm Effectiveness';
    case 'return':
      return 'Return Action';
    case 'escalate':
      return 'Escalate';
    case 'cancel':
      return 'Cancel Action';
  }
});

const isTransitionNoteRequired = computed(() =>
  ['verify', 'effectiveness', 'return', 'escalate', 'cancel'].includes(transitionMode.value)
);

const logActionEvent = (text: string) => {
  if (!actionItem.value) return;
  performanceActivityLogsStore.value.unshift({
    id: Date.now(),
    entityType: 'action',
    entityId: actionItem.value.id,
    actor: 'Yonas Alemu',
    action: text,
    timestamp: formatDisplayDate(todayIso())
  });
};

const handleStartProgress = () => {
  const item = actionItem.value;
  if (!item) return;
  item.improvement_action_status_lookup_value_id = 'in_progress';
  logActionEvent(`moved ${item.code} to In Progress.`);
  toast.info(`${item.code} marked In Progress.`);
};

const handleConfirmTransition = () => {
  const item = actionItem.value;
  if (!item) return;
  const note = transitionNote.value.trim();
  if (isTransitionNoteRequired.value && !note) {
    transitionError.value = 'Please enter a note before continuing.';
    return;
  }
  transitionError.value = '';

  switch (transitionMode.value) {
    case 'complete':
      item.improvement_action_status_lookup_value_id = 'completed';
      item.completed_at = transitionDate.value || todayIso();
      logActionEvent(`recorded supplier completion for ${item.code}${note ? ` — ${note}` : '.'}`);
      toast.success(`${item.code} marked Completed and moved to Verification.`);
      break;
    case 'verify':
      if (!item.completed_at) item.completed_at = todayIso();
      item.improvement_action_status_lookup_value_id = 'verified';
      item.verified_at = todayIso();
      item.verification_note = note;
      logActionEvent(`verified completion of ${item.code} — ${note}`);
      toast.success(`${item.code} completion verified.`);
      break;
    case 'effectiveness':
      item.effectiveness_verified_at = todayIso();
      item.effectiveness_note = note;
      logActionEvent(`confirmed lasting effectiveness for ${item.code} — ${note}`);
      toast.success(`${item.code} effectiveness confirmed.`);
      break;
    case 'return':
      item.improvement_action_status_lookup_value_id = 'in_progress';
      item.completed_at = null;
      item.verified_at = null;
      item.verification_note = `Returned to supplier: ${note}`;
      logActionEvent(`returned ${item.code} to supplier for further remediation — ${note}`);
      toast.warning(`${item.code} returned to In Progress.`);
      break;
    case 'escalate':
      item.improvement_action_status_lookup_value_id = 'escalated';
      logActionEvent(`escalated ${item.code} — ${note}`);
      toast.warning(`${item.code} escalated.`);
      break;
    case 'cancel':
      item.improvement_action_status_lookup_value_id = 'cancelled';
      logActionEvent(`cancelled ${item.code} — ${note}`);
      toast.info(`${item.code} cancelled.`);
      break;
  }

  showTransitionModal.value = false;
};

const showStepperActionsRow = computed(() => {
  if (!actionItem.value) return false;
  if (isInspectingPreviousStage.value) return true;
  return !isTerminal.value;
});

// Minimal ⋮ Top-Right Menu (secondary/exception actions only; stage CTA lives in Stepper Card)
const moreMenuItems = computed<DropdownMenuItem[]>(() => {
  const item = actionItem.value;
  if (!item) return [];
  const items: DropdownMenuItem[] = [];

  if (!['verified', 'cancelled', 'escalated'].includes(status.value)) {
    items.push({
      key: 'escalate',
      label: 'Escalate Action',
      icon: AlertTriangle,
      onClick: () => openTransitionModal('escalate')
    });
  }

  items.push({
    key: 'copy',
    label: 'Copy Action Code',
    icon: Copy,
    onClick: () => {
      navigator.clipboard?.writeText(item.code);
      toast.info(`Copied ${item.code}.`);
    }
  });

  if (!['verified', 'cancelled'].includes(status.value)) {
    items.push({ key: 'div-cancel', label: '', divider: true });
    items.push({
      key: 'cancel',
      label: 'Cancel Action',
      icon: X,
      destructive: true,
      onClick: () => openTransitionModal('cancel')
    });
  }

  return items;
});

const stageAlert = computed<{
  status: 'info' | 'warning' | 'error' | 'success';
  title: string;
  badge: string;
  description: string;
} | null>(() => {
  const item = actionItem.value;
  if (!item) return null;
  if (status.value === 'overdue') {
    return {
      status: 'warning',
      title: 'Past Target Due Date',
      badge: 'Overdue',
      description: `Due ${formatDisplayDate(item.target_date)}. Follow up with ${getPerformanceSupplierLabel(item.supplier_id)} or escalate from the top-right menu.`
    };
  }
  if (status.value === 'escalated') {
    return {
      status: 'error',
      title: 'Escalated Improvement Action',
      badge: 'Escalated',
      description: 'Management review is active. Once the supplier remediates, click Record Completion in the stepper above.'
    };
  }
  if (status.value === 'completed' && inspectedStage.value === 'verification') {
    return {
      status: 'info',
      title: 'Supplier Reported Completion — Ready for Verification',
      badge: 'Verify',
      description: `${getPerformanceSupplierLabel(item.supplier_id)} reported completion on ${formatDisplayDate(item.completed_at)}. Review evidence and verify or return to supplier.`
    };
  }
  if (status.value === 'verified' && !item.effectiveness_verified_at && inspectedStage.value === 'effectiveness') {
    return {
      status: 'info',
      title: 'Pending Post-Fix Effectiveness Check',
      badge: 'Follow-Up',
      description: `Completion was verified on ${formatDisplayDate(item.verified_at)}. Confirm below once upcoming deliveries stay compliant.`
    };
  }
  return null;
});

// Activity Log
const logFilter = ref<'all' | 'updates'>('all');
const allLogs = computed(() =>
  performanceActivityLogsStore.value.filter((a) => a.entityType === 'action' && a.entityId === actionId.value)
);
const visibleLogs = computed(() =>
  logFilter.value === 'all' ? allLogs.value : allLogs.value.filter((a) => /verified|effectiveness|updated|completed|returned|escalated/i.test(a.action))
);

const logFilterMenu = computed<DropdownMenuItem[]>(() => [
  { key: 'sec', sectionLabel: 'Filter Events' },
  { key: 'all', label: 'All Action Events', selected: logFilter.value === 'all', onClick: () => (logFilter.value = 'all') },
  { key: 'updates', label: 'Verification & Status', selected: logFilter.value === 'updates', onClick: () => (logFilter.value = 'updates') }
]);

const logMoreMenu = computed<DropdownMenuItem[]>(() => [
  {
    key: 'copy',
    label: 'Copy Action Code',
    icon: Copy,
    onClick: () => {
      if (actionItem.value) {
        navigator.clipboard?.writeText(actionItem.value.code);
        toast.info(`Copied ${actionItem.value.code}.`);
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
    <!-- Transparent Top Canvas Bar (Breadcrumb + Sealed Badge + Minimal Overflow Menu) -->
    <div class="detail-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template v-if="actionItem" #badge>
          <BaseBadge :color="getImprovementStatusColor(status)" size="sm">
            {{ getImprovementStatusLabel(status) }}
          </BaseBadge>
        </template>
      </AppBreadcrumb>

      <div v-if="actionItem && moreMenuItems.length > 0" class="top-bar-actions">
        <BaseDropdownMenu :items="moreMenuItems" minWidth="210px">
          <template #trigger="{ isOpen, toggle }">
            <AppButton
              variant="secondary-gray"
              size="md"
              :iconOnly="true"
              :active="isOpen"
              title="More actions"
              @click.stop="toggle"
            >
              <MoreVertical :size="16" />
            </AppButton>
          </template>
        </BaseDropdownMenu>
      </div>
    </div>

    <div v-if="!actionItem" class="detail-card empty-detail-card">
      <p class="empty-title">Improvement action not found</p>
      <p class="empty-sub">The requested improvement action does not exist in the current store.</p>
    </div>

    <div v-else class="dossier-column">
      <!-- CARD 1: Compact Single-Row Hero Card -->
      <div class="detail-card hero-card">
        <div class="hero-identity-row">
          <BaseAvatar
            :src="getSupplierLogoUrl(actionItem.supplier_id, getPerformanceSupplierLabel(actionItem.supplier_id))"
            :name="getPerformanceSupplierLabel(actionItem.supplier_id)"
            size="lg"
            status="company"
            :bordered="true"
            :placeholder="!getSupplierLogoUrl(actionItem.supplier_id, getPerformanceSupplierLabel(actionItem.supplier_id))"
          />
          <div class="hero-identity">
            <div class="hero-title-row">
              <h2 class="hero-title">{{ actionItem.code }} — {{ actionItem.title }}</h2>
              <BaseBadge :color="getImprovementTypeColor(actionItem.action_type_lookup_value_id)" size="sm">
                {{ getImprovementTypeLabel(actionItem.action_type_lookup_value_id) }}
              </BaseBadge>
            </div>
            <span class="hero-meta">
              {{ getPerformanceSupplierLabel(actionItem.supplier_id) }} · {{ getEntityLabel(actionItem.entity_id) }} · Owner: {{ getPerformanceEmployeeLabel(actionItem.owner_employee_id) }}
            </span>
          </div>
        </div>

        <div class="hero-right">
          <div class="hero-meta-grid">
            <div class="meta-pair">
              <span class="meta-label">Target Due Date</span>
              <span class="meta-value">{{ formatDisplayDate(actionItem.target_date) }}</span>
            </div>
            <div class="meta-pair">
              <span class="meta-label">Completed On</span>
              <span class="meta-value">{{ actionItem.completed_at ? formatDisplayDate(actionItem.completed_at) : 'Pending' }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- CARD 2: Dedicated RFQ-Style Inline Stepper + Thin Divider + Centered Stage Actions -->
      <div class="detail-card action-stepper-card">
        <div class="action-stepper-inline-wrap">
          <BaseStepper
            v-model="inspectedStage"
            :steps="interactiveSteps"
            variant="inline"
          />
        </div>

        <template v-if="showStepperActionsRow">
          <div class="action-stepper-divider" />

          <div class="action-stepper-actions">
            <AppButton
              v-if="isInspectingPreviousStage"
              variant="secondary-gray"
              size="md"
              @click="inspectedStage = liveStageId"
            >
              Go to Current Stage
              <template #icon-right><ArrowRight :size="16" /></template>
            </AppButton>

            <template v-else-if="inspectedStage === 'remediation'">
              <template v-if="status === 'open' || status === 'overdue'">
                <AppButton variant="secondary-gray" size="md" @click="openTransitionModal('complete')">
                  Record Completion
                </AppButton>
                <AppButton variant="primary" size="md" @click="handleStartProgress">
                  Mark In Progress
                  <template #icon-right><ArrowRight :size="16" /></template>
                </AppButton>
              </template>
              <AppButton
                v-else-if="status === 'in_progress' || status === 'escalated'"
                variant="primary"
                size="md"
                @click="openTransitionModal('complete')"
              >
                Record Completion
                <template #icon-right><ArrowRight :size="16" /></template>
              </AppButton>
            </template>

            <template v-else-if="inspectedStage === 'verification' && status === 'completed'">
              <AppButton variant="secondary-gray" size="md" @click="openTransitionModal('return')">
                Return to Supplier
              </AppButton>
              <AppButton variant="primary" size="md" @click="openTransitionModal('verify')">
                Verify Completion
                <template #icon-right><ArrowRight :size="16" /></template>
              </AppButton>
            </template>

            <AppButton
              v-else-if="inspectedStage === 'effectiveness' && status === 'verified' && !actionItem.effectiveness_verified_at"
              variant="primary"
              size="md"
              @click="openTransitionModal('effectiveness')"
            >
              Confirm Effectiveness
              <template #icon-right><ArrowRight :size="16" /></template>
            </AppButton>
          </div>
        </template>
      </div>

      <!-- CARD 3: Stage Content + Finding & Required Remediation -->
      <div class="detail-card blueprint-card">
        <div class="card-heading">
          <div class="stage-heading-row">
            <h3 class="card-title">{{ inspectedStageMeta.title }}</h3>
            <BaseBadge size="sm" color="blue">
              Stage {{ inspectedStageIndex }} of {{ stageOrder.length }}
            </BaseBadge>
          </div>
          <p class="card-subtitle">{{ inspectedStageMeta.subtitle }}</p>
        </div>

        <BaseAlert
          v-if="stageAlert"
          type="subtle"
          :status="stageAlert.status"
          :title="stageAlert.title"
          :description="stageAlert.description"
        >
          <template #title-badge>
            <BaseBadge :color="stageAlert.status === 'info' ? 'blue' : stageAlert.status" size="sm">
              {{ stageAlert.badge }}
            </BaseBadge>
          </template>
        </BaseAlert>

        <!-- Stage 1 & Stage 2: Finding & Required Supplier Action -->
        <div v-if="inspectedStage === 'raised' || inspectedStage === 'remediation'" class="remediation-stack">
          <div class="remediation-block">
            <span class="detail-label">Finding</span>
            <p class="detail-description">{{ stripHtml(actionItem.finding) }}</p>
          </div>
          <div class="remediation-block">
            <span class="detail-label">Required Supplier Action</span>
            <p class="detail-description">{{ stripHtml(actionItem.required_action) }}</p>
          </div>
        </div>

        <!-- Stage 3: Verification Check Details -->
        <div v-else-if="inspectedStage === 'verification'" class="remediation-stack">
          <div class="remediation-block">
            <span class="detail-label">Required Supplier Action (Verification Reference)</span>
            <p class="detail-description">{{ stripHtml(actionItem.required_action) }}</p>
          </div>
          <div class="remediation-block">
            <span class="detail-label">Verification Findings</span>
            <p class="detail-description">
              {{ stripHtml(actionItem.verification_note) || 'Pending procurement verification check. Click Verify Completion above once inspected.' }}
            </p>
          </div>
        </div>

        <!-- Stage 4: Effectiveness Check Details -->
        <div v-else class="remediation-stack">
          <div class="remediation-block">
            <span class="detail-label">Verification Findings</span>
            <p class="detail-description">
              {{ stripHtml(actionItem.verification_note) || 'Completion verified.' }}
            </p>
          </div>
          <div class="remediation-block">
            <span class="detail-label">Post-Fix Effectiveness Note</span>
            <p class="detail-description">
              {{ stripHtml(actionItem.effectiveness_note) || 'Pending post-remediation effectiveness confirmation over upcoming deliveries.' }}
            </p>
          </div>
        </div>
      </div>

      <!-- Secondary (Collapsed): Action Overview & Traceability -->
      <BaseCollapsible title="Action Overview & Traceability" :default-open="false" radius="lg">
        <div class="detail-grid-3">
          <div class="detail-field">
            <span class="detail-label">Linked Scorecard</span>
            <button
              v-if="linkedScorecard"
              type="button"
              class="detail-link-btn"
              @click="router.push(`/procurement/scorecards/${linkedScorecard.id}`)"
            >
              {{ linkedScorecard.scorecard_number }}
            </button>
            <span v-else class="detail-value">—</span>
          </div>
          <div class="detail-field">
            <span class="detail-label">Linked Supplier Claim</span>
            <span class="detail-value">{{ actionItem.supplier_claim_id || '—' }}</span>
          </div>
          <div class="detail-field">
            <span class="detail-label">Follow-Up Owner</span>
            <span class="detail-value">{{ getPerformanceEmployeeLabel(actionItem.owner_employee_id) }}</span>
          </div>
          <div class="detail-field">
            <span class="detail-label">Supplier Completed At</span>
            <span class="detail-value">{{ actionItem.completed_at ? formatDisplayDate(actionItem.completed_at) : '—' }}</span>
          </div>
          <div class="detail-field">
            <span class="detail-label">Procurement Verified At</span>
            <span class="detail-value">{{ actionItem.verified_at ? formatDisplayDate(actionItem.verified_at) : '—' }}</span>
          </div>
          <div class="detail-field">
            <span class="detail-label">Effectiveness Confirmed At</span>
            <span class="detail-value">{{ actionItem.effectiveness_verified_at ? formatDisplayDate(actionItem.effectiveness_verified_at) : '—' }}</span>
          </div>
        </div>
      </BaseCollapsible>

      <!-- Canonical Activity Log -->
      <section class="activity-log-section">
        <div class="activity-header-row">
          <h3 class="activity-section-title">Activity Log</h3>
          <div class="activity-header-actions">
            <BaseDropdownMenu :items="logFilterMenu" minWidth="200px">
              <template #trigger="{ isOpen, toggle }">
                <AppButton variant="secondary-gray" size="md" :iconOnly="true" :active="isOpen || logFilter !== 'all'" title="Filter activity" @click.stop="toggle">
                  <Filter :size="16" />
                </AppButton>
              </template>
            </BaseDropdownMenu>
            <BaseDropdownMenu :items="logMoreMenu" minWidth="210px">
              <template #trigger="{ isOpen, toggle }">
                <AppButton variant="secondary-gray" size="md" :iconOnly="true" :active="isOpen" title="Activity actions" @click.stop="toggle">
                  <MoreVertical :size="16" />
                </AppButton>
              </template>
            </BaseDropdownMenu>
          </div>
        </div>

        <div v-if="visibleLogs.length === 0" class="activity-empty-state">No action history recorded yet.</div>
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
                  <AppButton variant="secondary-gray" size="md" @click="router.push(entry.linkTo)">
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

    <!-- Compact Operational Transition Modal -->
    <QuickCreateModal
      v-model:show="showTransitionModal"
      :title="transitionModalTitle"
      width="md"
      :showExpandButton="false"
      :saveLabel="transitionSaveLabel"
      @save="handleConfirmTransition"
    >
      <div class="modal-stack">
        <FormInput
          v-if="transitionMode === 'complete'"
          v-model="transitionDate"
          type="date"
          label="Completion Date"
          required
        />
        <FormTextarea
          v-model="transitionNote"
          :label="transitionNoteLabel"
          :rows="3"
          :required="isTransitionNoteRequired"
          :error="transitionError"
        />
      </div>
    </QuickCreateModal>
  </div>
</template>

<style scoped>
.detail-page { display: flex; flex-direction: column; gap: 20px; }
.detail-top-bar { display: flex; align-items: center; justify-content: space-between; gap: 16px; background: transparent; padding: 0; flex-wrap: wrap; }
.top-bar-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.dossier-column { display: flex; flex-direction: column; gap: 20px; min-width: 0; }
.detail-card { background-color: var(--alias-color-background-surface-elevated, #ffffff); border: 1px solid var(--alias-color-border-subtle, #e5e5e5); border-radius: 16px; overflow: hidden; }
.empty-detail-card { padding: 48px 24px; text-align: center; }
.empty-title { margin: 0; font-size: var(--qmt-font-size-md, 14px); font-weight: 600; color: var(--alias-color-text-secondary, #404040); }
.empty-sub { margin: 6px 0 0; font-size: var(--qmt-font-size-sm, 13px); color: var(--alias-color-text-tertiary, #737373); }
.hero-card { padding: 16px 20px; display: flex; align-items: center; justify-content: space-between; gap: 20px; flex-wrap: wrap; }
.hero-identity-row { display: flex; align-items: center; gap: 14px; min-width: 0; }
.hero-identity { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.hero-title-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.hero-title { margin: 0; font-size: var(--qmt-font-size-md, 14px); font-weight: 600; color: var(--alias-color-text-secondary, #404040); }
.hero-meta { font-size: var(--qmt-font-size-sm, 13px); color: var(--alias-color-text-tertiary, #737373); }
.hero-right { display: flex; flex-direction: column; align-items: flex-end; gap: 12px; }
.hero-meta-grid { display: flex; align-items: center; gap: 24px; }
.meta-pair { display: flex; flex-direction: column; align-items: flex-end; gap: 2px; }
.meta-label { font-size: var(--qmt-font-size-xs, 11px); color: var(--alias-color-text-tertiary, #737373); }
.meta-value { font-size: var(--qmt-font-size-sm, 13px); font-weight: 600; color: var(--alias-color-text-secondary, #404040); font-variant-numeric: tabular-nums; }
.action-stepper-card { padding: 20px 24px; display: flex; flex-direction: column; gap: 16px; border-radius: 16px; }
.action-stepper-inline-wrap { width: 100%; }
.action-stepper-divider { width: 100%; height: 1px; background-color: var(--alias-color-border-subtle, #e5e5e5); }
.action-stepper-actions { display: flex; align-items: center; justify-content: center; gap: 10px; flex-wrap: wrap; }
.blueprint-card { padding: 24px; display: flex; flex-direction: column; gap: 16px; }
.card-heading { display: flex; flex-direction: column; gap: 4px; }
.stage-heading-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.card-title { margin: 0; font-size: var(--qmt-font-size-md, 14px); font-weight: 600; color: var(--alias-color-text-secondary, #404040); }
.card-subtitle { margin: 0; font-size: var(--qmt-font-size-sm, 13px); color: var(--alias-color-text-tertiary, #737373); }
.remediation-stack { display: flex; flex-direction: column; gap: 12px; }
.remediation-block { background-color: var(--alias-color-background-primary, #fafafa); border: 1px solid var(--alias-color-border-subtle, #e5e5e5); border-radius: 10px; padding: 12px 14px; display: flex; flex-direction: column; gap: 4px; }
.detail-grid-3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 18px 24px; }
.detail-field { display: flex; flex-direction: column; gap: 4px; }
.detail-label { font-size: var(--qmt-font-size-xs, 11px); color: var(--alias-color-text-tertiary, #737373); }
.detail-value { font-size: var(--qmt-font-size-sm, 13px); font-weight: 500; color: var(--alias-color-text-secondary, #404040); }
.detail-link-btn { border: none; background: transparent; padding: 0; font-size: var(--qmt-font-size-sm, 13px); font-weight: 500; color: var(--alias-color-text-brand-primary, #0b529c); cursor: pointer; text-align: left; }
.detail-link-btn:hover { text-decoration: underline; }
.detail-description { margin: 0; font-size: var(--qmt-font-size-sm, 13px); line-height: 1.6; color: var(--alias-color-text-secondary, #404040); }
.modal-stack { display: flex; flex-direction: column; gap: 14px; }
.activity-log-section { display: flex; flex-direction: column; gap: 18px; padding-top: 8px; }
.activity-header-row { display: flex; align-items: center; justify-content: space-between; }
.activity-section-title { margin: 0; font-size: var(--qmt-font-size-lg, 16px); font-weight: 600; color: var(--alias-color-text-secondary, #404040); }
.activity-header-actions { display: flex; align-items: center; gap: 8px; }
.activity-empty-state { font-size: var(--qmt-font-size-sm, 13px); color: var(--alias-color-text-tertiary, #737373); }
.activity-timeline { display: flex; flex-direction: column; }
.activity-row { display: flex; gap: 16px; }
.timeline-track { display: flex; flex-direction: column; align-items: center; width: 14px; flex-shrink: 0; padding-top: 8px; }
.timeline-dot { width: 5px; height: 5px; border-radius: 50%; background-color: var(--alias-color-icon-tertiary, #737373); flex-shrink: 0; }
.timeline-dot.latest { background-color: var(--alias-color-icon-secondary, #404040); }
.timeline-line { width: 1px; flex: 1; background-color: var(--alias-color-background-tertiary, #e5e5e5); margin: 8px 0; min-height: 24px; }
.activity-body { flex: 1; min-width: 0; padding-bottom: 20px; }
.activity-text { margin: 0; font-size: var(--qmt-font-size-sm, 13px); line-height: 1.6; color: var(--alias-color-text-tertiary, #737373); }
.activity-text strong { color: var(--alias-color-text-secondary, #404040); font-weight: 600; }
.activity-inline-actions { display: inline-flex; align-items: center; gap: 8px; margin-left: 10px; vertical-align: middle; opacity: 0; pointer-events: none; transition: opacity 0.15s ease; }
.activity-row:hover .activity-inline-actions, .activity-row:focus-within .activity-inline-actions { opacity: 1; pointer-events: auto; }
@media (max-width: 720px) { .detail-grid-3 { grid-template-columns: 1fr; } }
</style>
