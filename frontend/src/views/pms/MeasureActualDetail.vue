<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  MoreVertical,
  ArrowRight,
  Edit2,
  ExternalLink,
  Check,
  X,
  Filter,
  Copy,
  Printer
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import ApprovalWorkflowRail, {
  type ApprovalResolutionOption,
  type ApprovalStatusSummary,
  type ApprovalWorkflowStep
} from '../../components/common/workflow/ApprovalWorkflowRail.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import FormFileUpload, { type UploadedDocumentFile } from '../../components/common/forms/FormFileUpload.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import MetricCard from '../../components/common/ui/MetricCard.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import { useToast } from '../../composables/useToast';
import { formatDisplayDate, formatDisplayDateRange, todayIso } from '../../utils/dateFormat';
import { currentEmployeeId } from './evaluationSharedData';
import { getEntityById } from './performancePeriodData';
import {
  pmsEmployeesCatalog,
  getEmployeeRefById,
  getPeriodRefById,
  measureUnitOptions,
  measurePolarityOptions
} from './scorecardData';
import { getBucketLabel } from './actionPlanData';
import {
  withUnit,
  scorecardMeasureActualsStore,
  actualEvidenceStore,
  evidenceBlocker,
  getSignoffStepHolder,
  startSignoff,
  getActualApprovals,
  getDataStateLabel,
  getDataStateColor,
  getAssuranceLabel,
  getAssuranceColor,
  getSourceLabel,
  getSignoffRoleLabel,
  getSignoffDecisionLabel,
  getSignoffDecisionColor,
  getRoleApprovalDecision,
  getStatusBandById,
  computeMeasureAchievementPercent,
  resolveStatusBand,
  getFrameworkIdForScorecard,
  formatMeasureNumeric,
  resolveActualMeasureMeta
} from './measureActualData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();
const { confirmActivate, confirmDeactivate } = useConfirmDelete();

const actualId = computed(() => Number(route.params.id));
const actual = computed(
  () => scorecardMeasureActualsStore.value.find((r) => r.id === actualId.value) || null
);

const meta = computed(() => (actual.value ? resolveActualMeasureMeta(actual.value) : null));
const entity = computed(() => (actual.value ? getEntityById(actual.value.entity_id) : null));
const period = computed(() =>
  meta.value?.scorecard ? getPeriodRefById(meta.value.scorecard.performance_period_id) : null
);
const statusBand = computed(() => getStatusBandById(actual.value?.status_band_id));
const evidence = computed(() => (actual.value ? actualEvidenceStore.value[actual.value.id] ?? [] : []));
const signedInName = computed(() => getEmployeeRefById(currentEmployeeId.value)?.name || 'Collector');
const approvals = computed(() => (actual.value ? getActualApprovals(actual.value.id) : []));

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Measure Results', to: '/pms/measure-actuals' },
  { label: actual.value ? actual.value.code : 'Result' }
]);

const unitLabel = computed(() => {
  const u = meta.value?.unit;
  return measureUnitOptions.find((o) => o.value === u)?.label || u || '—';
});

const polarityLabel = computed(() => {
  const p = meta.value?.polarity;
  return measurePolarityOptions.find((o) => o.value === p)?.label || p || '—';
});

// ─── Top-Bar Lifecycle & Menu Actions ────────────────────────────────────────

/** A returned result can go back unchanged, for example with new evidence. */
const showSubmitCta = computed(
  () =>
    actual.value?.state === 'active' &&
    !actual.value.locked_at &&
    actual.value.actual_value !== null &&
    actual.value.assurance_state === 'returned'
);

function handleSubmitReading() {
  if (!actual.value) return;
  const blocker = evidenceBlocker(meta.value?.measure, evidence.value);
  if (blocker) {
    openReadingModal(false);
    readingModal.errors.evidence = blocker;
    return;
  }
  startSignoff(actual.value);
  actual.value.activity_log.unshift({
    id: Date.now(),
    actor: signedInName.value,
    action: `submitted ${actual.value.code} (${actual.value.actual_value}) for sign-off.`,
    changed_at: todayIso()
  });
  toast.success(`${actual.value.code} submitted.`);
}

async function handleToggleState() {
  if (!actual.value) return;
  const label = `${actual.value.code} — ${meta.value?.measureName || 'Result'}`;
  if (actual.value.state === 'active') {
    const ok = await confirmDeactivate({ entityType: 'Measure Result', entityName: label });
    if (!ok) return;
    actual.value.state = 'inactive';
    toast.success(`${actual.value.code} deactivated.`);
  } else {
    const ok = await confirmActivate({ entityType: 'Measure Result', entityName: label });
    if (!ok) return;
    actual.value.state = 'active';
    toast.success(`${actual.value.code} activated.`);
  }
}

const topMenuItems = computed<DropdownMenuItem[]>(() => {
  if (!actual.value) return [];
  const items: DropdownMenuItem[] = [];
  if (!actual.value.locked_at && actual.value.state === 'active') {
    items.push({
      key: 'edit',
      label: 'Edit',
      icon: Edit2,
      onClick: () => router.push(`/pms/measure-actuals/${actual.value!.id}/edit`)
    });
  }
  if (actual.value.locked_at && actual.value.state === 'active') {
    items.push({
      key: 'correct',
      label: 'Correct',
      icon: Edit2,
      onClick: () => openReadingModal(true)
    });
  }
  items.push({
    key: 'scorecard',
    label: 'Open Scorecard',
    icon: ExternalLink,
    onClick: () => router.push(`/pms/scorecards/${actual.value!.scorecard_id}`)
  });
  items.push({ key: 'div-life', divider: true });
  items.push({
    key: 'state',
    label: actual.value.state === 'active' ? 'Deactivate' : 'Activate',
    icon: actual.value.state === 'active' ? X : Check,
    onClick: handleToggleState
  });
  return items;
});

// ─── Right-Hand ApprovalWorkflowRail (ScorecardMeasureActualApproval) ───────

const isRailCollapsed = ref(false);
const resolution = ref('');
const remark = ref('');
const decisionErrors = reactive({ resolution: '', remark: '' });

const activeApprovalStep = computed(() =>
  approvals.value.find((s) => s.decision === 'pending') || null
);

const canDecide = computed(() => {
  if (!actual.value || actual.value.state !== 'active' || actual.value.locked_at) return false;
  if (actual.value.data_state === 'missing') return false;
  return (
    Boolean(activeApprovalStep.value) &&
    (actual.value.assurance_state === 'pending' ||
      actual.value.assurance_state === 'in_progress')
  );
});

const resolutionOptions = computed<ApprovalResolutionOption[]>(() => {
  const role = activeApprovalStep.value?.role || 'validator';
  const acceptLabel =
    role === 'validator' ? 'Validate' : role === 'verifier' ? 'Verify' : 'Approve';
  return [
    { value: 'accepted', label: acceptLabel },
    { value: 'returned', label: 'Return' },
    { value: 'rejected', label: 'Reject' }
  ];
});

const approvalSteps = computed<ApprovalWorkflowStep[]>(() => {
  if (approvals.value.length === 0) return [];
  let seenActive = false;
  return approvals.value.map((step) => {
    const holder = getEmployeeRefById(step.acted_by_employee_id || step.assigned_employee_id);
    const holderName = getSignoffStepHolder(step);
    let state: ApprovalWorkflowStep['state'] = 'queued';
    if (step.outcome === 'accepted') {
      state = 'done';
    } else if (step.outcome === 'returned' || step.outcome === 'rejected') {
      state = 'error';
    } else if (!seenActive && canDecide.value) {
      state = 'active';
      seenActive = true;
    }
    return {
      id: step.id,
      title: getSignoffRoleLabel(step.role),
      subtitle: holder ? `${holder.name} · ${holder.title}` : holderName,
      timestamp: step.acted_at ? formatDisplayDate(step.acted_at) : undefined,
      remarks: step.note || undefined,
      state
    };
  });
});

const railStatusSummary = computed<ApprovalStatusSummary | null>(() => {
  if (!actual.value || canDecide.value) return null;
  const lastActed = [...approvals.value].reverse().find((s) => s.acted_at);
  const lastActor = lastActed
    ? getEmployeeRefById(lastActed.acted_by_employee_id || lastActed.assigned_employee_id)
    : null;

  if (actual.value.assurance_state === 'accepted') {
    return {
      variant: 'approved',
      sectionTitle: 'Assurance Complete',
      sectionDescription: 'All required validation and verification steps are complete.',
      sealHeading: actual.value.locked_at ? 'Accepted & Locked' : 'Assurance Accepted',
      sealMeta: actual.value.locked_at
        ? `Locked ${formatDisplayDate(actual.value.locked_at)}`
        : lastActed?.acted_at
        ? `Signed ${formatDisplayDate(lastActed.acted_at)}`
        : undefined,
      signatoryName: lastActor?.name,
      signatoryRole: lastActor?.title,
      quote: lastActed?.note || undefined
    };
  }

  if (actual.value.assurance_state === 'not_required') {
    return {
      variant: 'approved',
      sectionTitle: 'No Sign-Off Required',
      sectionDescription: 'This measure records results directly without an approval chain.',
      sealHeading: 'Direct Result'
    };
  }

  if (actual.value.assurance_state === 'returned') {
    return {
      variant: 'returned',
      sectionTitle: 'Returned to Collector',
      sectionDescription: 'Update the result and resubmit to restart sign-off.',
      sealHeading: 'Returned for Revision',
      signatoryName: lastActor?.name,
      signatoryRole: lastActor?.title,
      quote: lastActed?.note || undefined
    };
  }

  if (actual.value.assurance_state === 'rejected') {
    return {
      variant: 'rejected',
      sectionTitle: 'Result Rejected',
      sectionDescription: 'This result did not pass assurance verification.',
      sealHeading: 'Rejected',
      signatoryName: lastActor?.name,
      signatoryRole: lastActor?.title,
      quote: lastActed?.note || undefined
    };
  }

  return {
    variant: 'waiting',
    sectionTitle: 'No Result Yet',
    sectionDescription: 'Enter the result before anyone can sign it off.'
  };
});

function submitDecision() {
  if (!actual.value || !activeApprovalStep.value) return;
  decisionErrors.resolution = '';
  decisionErrors.remark = '';

  if (!resolution.value) {
    decisionErrors.resolution = 'Select a decision resolution.';
    return;
  }
  if ((resolution.value === 'returned' || resolution.value === 'rejected') && !remark.value.trim()) {
    decisionErrors.remark = 'Provide a remark explaining the return or rejection reason.';
    return;
  }

  const stamp = todayIso();
  const step = activeApprovalStep.value;
  // A unit, position or committee holds the step: whoever is signed in acts for it
  const actorId = step.assigned_employee_id ?? currentEmployeeId.value;
  const actor = getEmployeeRefById(actorId);

  if (resolution.value === 'accepted') {
    step.outcome = 'accepted';
    step.decision = getRoleApprovalDecision(step.role);
    step.acted_by_employee_id = actorId;
    step.acted_at = stamp;
    step.note = remark.value.trim() || step.note;

    const remaining = approvals.value.some((s) => s.decision === 'pending');
    if (remaining) {
      actual.value.assurance_state = 'in_progress';
      actual.value.activity_log.unshift({
        id: Date.now(),
        actor: actor?.name || 'Validator',
        action: `${step.decision} result ${actual.value.code} and forwarded to next step.`,
        changed_at: stamp
      });
    } else {
      actual.value.assurance_state = 'accepted';
      actual.value.data_state = 'final';
      actual.value.locked_at = stamp;
      actual.value.locked_by_employee_id = actorId;
      actual.value.activity_log.unshift({
        id: Date.now(),
        actor: actor?.name || 'Verifier',
        action: `${step.decision} and locked final result ${actual.value.code}.`,
        changed_at: stamp
      });
    }
    toast.success(`Result ${step.decision}.`);
  } else {
    const isReturn = resolution.value === 'returned';
    step.outcome = isReturn ? 'returned' : 'rejected';
    step.decision = isReturn ? 'returned' : 'rejected';
    step.acted_by_employee_id = actorId;
    step.acted_at = stamp;
    step.note = remark.value.trim();

    actual.value.assurance_state = isReturn ? 'returned' : 'rejected';
    actual.value.activity_log.unshift({
      id: Date.now(),
      actor: actor?.name || 'Reviewer',
      action: `${isReturn ? 'returned' : 'rejected'} ${actual.value.code}: ${remark.value.trim()}`,
      changed_at: stamp
    });
    toast.warning(isReturn ? 'Result returned to collector.' : 'Result rejected.');
  }

  resolution.value = '';
  remark.value = '';
}

// ─── Enter / Update / Locked Correction Modal ───────────────────────────────

const approverOptions = computed(() =>
  pmsEmployeesCatalog
    .filter((e) => !actual.value || e.entity_id === actual.value.entity_id)
    // Nobody authorises their own correction
    .filter((e) => e.id !== currentEmployeeId.value)
    .map((e) => ({ value: String(e.id), label: e.name }))
);

/** Once the period is closed, a correction needs someone else's authorisation. */
const needsAuthorisation = computed(() => period.value?.period_state === 'closed');

const readingModal = reactive({
  open: false,
  isLockedCorrection: false,
  actual_value: '',
  problems: '',
  solutions: '',
  correction_reason: '',
  approved_by_employee_id: '',
  evidence: [] as UploadedDocumentFile[],
  errors: {
    actual_value: '',
    evidence: '',
    correction_reason: '',
    approved_by_employee_id: ''
  }
});

function openReadingModal(lockedMode: boolean) {
  if (!actual.value) return;
  readingModal.isLockedCorrection = lockedMode;
  readingModal.actual_value =
    actual.value.actual_value !== null ? String(actual.value.actual_value) : '';
  readingModal.problems = actual.value.problems || '';
  readingModal.solutions = actual.value.solutions || '';
  readingModal.correction_reason = '';
  readingModal.evidence = [...evidence.value];
  readingModal.errors.evidence = '';
  readingModal.approved_by_employee_id = '';
  readingModal.errors.actual_value = '';
  readingModal.errors.correction_reason = '';
  readingModal.errors.approved_by_employee_id = '';
  readingModal.open = true;
}

onMounted(() => {
  if (route.query.correct === '1' && actual.value?.locked_at) {
    openReadingModal(true);
  } else if (route.query.record === '1' && actual.value && !actual.value.locked_at) {
    openReadingModal(false);
  }
});

function saveReadingModal() {
  if (!actual.value || !meta.value) return;
  readingModal.errors.actual_value = '';
  readingModal.errors.correction_reason = '';
  readingModal.errors.approved_by_employee_id = '';

  if (readingModal.actual_value === '' || Number.isNaN(Number(readingModal.actual_value))) {
    readingModal.errors.actual_value = 'Enter the result as a number.';
    return;
  }
  readingModal.errors.evidence = evidenceBlocker(meta.value.measure, readingModal.evidence);
  if (readingModal.errors.evidence) return;
  if (readingModal.isLockedCorrection && needsAuthorisation.value && !readingModal.approved_by_employee_id) {
    readingModal.errors.approved_by_employee_id = 'Select authorizing approver.';
    return;
  }
  if (readingModal.isLockedCorrection && !readingModal.correction_reason.trim()) {
    readingModal.errors.correction_reason = 'Enter the reason for correcting a locked result.';
    return;
  }

  const prevValue = actual.value.actual_value;
  const nextValue = Number(readingModal.actual_value);
  const pct = computeMeasureAchievementPercent(
    nextValue,
    actual.value.target_value,
    meta.value.polarity,
    { min: meta.value.measure?.range_min, max: meta.value.measure?.range_max }
  );
  const fwId = getFrameworkIdForScorecard(actual.value.scorecard_id);
  const band = resolveStatusBand(fwId, pct);

  actual.value.actual_value = nextValue;
  actual.value.achievement_percent = pct;
  actual.value.status_band_id = band?.id ?? null;
  actual.value.problems = readingModal.problems.trim() || null;
  actual.value.solutions = readingModal.solutions.trim() || null;
  actualEvidenceStore.value[actual.value.id] = [...readingModal.evidence];

  const stamp = todayIso();
  if (readingModal.isLockedCorrection) {
    const authEmp = getEmployeeRefById(Number(readingModal.approved_by_employee_id));
    actual.value.data_state = 'corrected';
    actual.value.correction_reason = readingModal.correction_reason.trim();
    actual.value.corrected_by_employee_id = currentEmployeeId.value;
    actual.value.correction_approved_by_employee_id = readingModal.approved_by_employee_id
      ? Number(readingModal.approved_by_employee_id)
      : null;
    actual.value.corrected_at = stamp;
    actual.value.activity_log.unshift({
      id: Date.now(),
      actor: signedInName.value,
      action: `corrected locked result from ${prevValue ?? '—'} to ${nextValue}${authEmp ? ` (authorised by ${authEmp.name})` : ''}.`,
      changed_at: stamp
    });
    toast.success('Locked result corrected and logged.');
  } else {
    actual.value.entered_at = stamp;
    actual.value.entered_by_employee_id = currentEmployeeId.value;
    startSignoff(actual.value);
    actual.value.activity_log.unshift({
      id: Date.now(),
      actor: signedInName.value,
      action: `entered ${actual.value.code} at ${nextValue}.`,
      changed_at: stamp
    });
    toast.success(approvals.value.length > 0 ? 'Result sent for sign-off.' : 'Result saved.');
  }

  readingModal.open = false;
}

// ─── Canonical Activity Log ──────────────────────────────────────────────────

const activityFilter = ref<'all' | 'recent'>('all');
const filteredActivityLogs = computed(() => {
  if (!actual.value) return [];
  return activityFilter.value === 'recent'
    ? actual.value.activity_log.slice(0, 3)
    : actual.value.activity_log;
});

const activityFilterItems = computed<DropdownMenuItem[]>(() => [
  { key: 'sec-log', sectionLabel: 'Filter Entries' },
  {
    key: 'all',
    label: 'All Activity',
    selected: activityFilter.value === 'all',
    onClick: () => {
      activityFilter.value = 'all';
    }
  },
  {
    key: 'recent',
    label: 'Latest 3 Entries',
    selected: activityFilter.value === 'recent',
    onClick: () => {
      activityFilter.value = 'recent';
    }
  }
]);

const activityMoreItems = computed<DropdownMenuItem[]>(() => [
  {
    key: 'copy',
    label: 'Copy Code',
    icon: Copy,
    onClick: async () => {
      if (!actual.value) return;
      try {
        await navigator.clipboard.writeText(actual.value.code);
      } catch {
        // Ignore clipboard unavailability
      }
      toast.success(`Copied ${actual.value.code}.`);
    }
  },
  {
    key: 'print',
    label: 'Print Summary',
    icon: Printer,
    onClick: () => window.print()
  }
]);
</script>

<template>
  <div v-if="actual && meta" class="detail-page">
    <!-- Transparent Canvas Top Bar -->
    <div class="detail-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <BaseBadge :color="getAssuranceColor(actual.assurance_state)" size="sm">
            {{ getAssuranceLabel(actual.assurance_state) }}
          </BaseBadge>
        </template>
      </AppBreadcrumb>

      <div class="top-bar-actions">
        <BaseDropdownMenu :items="topMenuItems" align="right">
          <template #trigger="{ toggle }">
            <AppButton variant="secondary-gray" size="md" :iconOnly="true" @click="toggle">
              <MoreVertical :size="16" />
            </AppButton>
          </template>
        </BaseDropdownMenu>

        <AppButton
          v-if="showSubmitCta"
          variant="primary"
          size="md"
          @click="handleSubmitReading"
        >
          <span>Submit</span>
          <ArrowRight :size="15" />
        </AppButton>
      </div>
    </div>

    <!-- Archetype 1 Split Layout: Left Dossier + Right ApprovalWorkflowRail -->
    <div class="detail-layout" :class="{ 'rail-collapsed': isRailCollapsed }">
      <div class="detail-main-column">
        <!-- Card 1: Measure Result Hero & 4-Box Summary -->
        <section class="detail-card">
          <div class="hero-block">
            <div class="hero-title-row">
              <h2 class="hero-title">{{ meta.measureName }}</h2>
              <BaseBadge :color="getDataStateColor(actual.data_state)" size="sm">
                {{ getDataStateLabel(actual.data_state) }}
              </BaseBadge>
            </div>
            <div class="hero-meta-row">
              <router-link
                v-if="meta.scorecard"
                :to="`/pms/scorecards/${meta.scorecard.id}`"
                class="inline-entity-link"
              >
                {{ meta.scorecard.code }} · {{ meta.scorecard.name }}
              </router-link>
              <span v-if="period">{{ period.name }}</span>
              <span class="tabular-nums">{{ formatDisplayDateRange(actual.bucket_start, actual.bucket_end) }}</span>
            </div>
          </div>

          <BaseAlert
            v-if="actual.data_state === 'missing'"
            type="subtle"
            status="warning"
            title="Result Missing"
            description="No result has been entered for these dates yet. Enter it to start the sign-off."
          >
            <template #button>
              <AppButton variant="secondary-gray" size="md" @click="openReadingModal(false)">
                Create Result
                <template #icon-right><ExternalLink :size="14" /></template>
              </AppButton>
            </template>
          </BaseAlert>

          <BaseAlert
            v-else-if="actual.assurance_state === 'returned'"
            type="subtle"
            status="warning"
            title="Returned for Correction"
            :description="approvals.find((a) => a.outcome === 'returned')?.note || 'Reviewer requested supporting reconciliation before resubmission.'"
          >
            <template #button>
              <AppButton variant="secondary-gray" size="md" @click="openReadingModal(false)">
                Edit Result
                <template #icon-right><ExternalLink :size="14" /></template>
              </AppButton>
            </template>
          </BaseAlert>

          <BaseAlert
            v-else-if="actual.data_state === 'corrected' && actual.correction_reason"
            type="subtle"
            status="info"
            title="Locked Result Corrected"
            :description="`${actual.correction_reason} — Corrected ${actual.corrected_at ? formatDisplayDate(actual.corrected_at) : ''}`"
          >
            <template #title-badge>
              <BaseBadge color="blue" size="sm">Corrected</BaseBadge>
            </template>
          </BaseAlert>

          <div class="summary-boxes">
            <MetricCard
              label="Target"
              :value="formatMeasureNumeric(actual.target_value, meta.unit, meta.currency)"
              :show-change="false"
              :show-menu="false"
            />
            <MetricCard
              label="Result"
              :value="formatMeasureNumeric(actual.actual_value, meta.unit, meta.currency)"
              :show-change="false"
              :show-menu="false"
            />
            <MetricCard
              label="Achievement"
              :value="actual.achievement_percent !== null ? `${actual.achievement_percent.toFixed(1)}%` : '—'"
              :show-change="false"
              :show-menu="false"
            >
              <template v-if="statusBand" #bottom>
                <BaseBadge :color="statusBand.badge_color" size="sm">{{ statusBand.name }}</BaseBadge>
              </template>
            </MetricCard>
          </div>
        </section>

        <!-- Card 2: Sign-Off Chain (Flush Table Card) -->
        <section class="detail-card flush-table-card">
          <div class="table-card-header">
            <h3 class="section-title">Sign-Off</h3>
            <span class="table-count-note">{{ approvals.length }} Steps</span>
          </div>

          <div class="table-scroll-x">
            <table class="erp-table">
              <thead>
                <tr>
                  <th>Step</th>
                  <th>Role</th>
                  <th>Signed By</th>
                  <th>Decision</th>
                  <th>Signed On</th>
                  <th>Note</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(step, idx) in approvals" :key="step.id">
                  <td class="tabular-nums">{{ idx + 1 }}</td>
                  <td>{{ getSignoffRoleLabel(step.role) }}</td>
                  <td>
                    {{
                      getSignoffStepHolder(step)
                    }}
                  </td>
                  <td>
                    <BaseBadge :color="getSignoffDecisionColor(step.decision)" size="sm">
                      {{ getSignoffDecisionLabel(step.decision) }}
                    </BaseBadge>
                  </td>
                  <td class="tabular-nums">{{ step.acted_at ? formatDisplayDate(step.acted_at) : '—' }}</td>
                  <td>{{ step.note || '—' }}</td>
                </tr>
                <tr v-if="approvals.length === 0">
                  <td colspan="6" class="empty-table-cell">
                    No sign-off steps required for this measure result.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <!-- Evidence -->
        <section v-if="meta.measure?.requires_evidence || evidence.length > 0" class="detail-card">
          <FormFileUpload v-if="evidence.length > 0" :model-value="evidence" label="Evidence" disabled />
          <template v-else>
            <h3 class="section-title">Evidence</h3>
            <span class="table-count-note">None yet. This measure needs it before a result can be final.</span>
          </template>
        </section>

        <!-- Card 3: Details (Collapsed by Default) -->
        <BaseCollapsible title="Details" :default-open="false" radius="md">
          <div class="kv-grid-3">
            <div class="kv-item">
              <span class="kv-label">Entity</span>
              <span class="kv-value">{{ entity?.name || '—' }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Objective</span>
              <span class="kv-value">{{ meta.objective?.name || '—' }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Interval</span>
              <span class="kv-value">{{ getBucketLabel(actual.bucket) }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Unit</span>
              <span class="kv-value">{{ unitLabel }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Polarity</span>
              <span class="kv-value">{{ polarityLabel }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Source</span>
              <span class="kv-value">{{ getSourceLabel(actual.source_type) }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Collector</span>
              <span class="kv-value">{{ meta.collectorName }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Entered At</span>
              <span class="kv-value tabular-nums">
                {{ actual.entered_at ? formatDisplayDate(actual.entered_at) : '—' }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Locked At</span>
              <span class="kv-value tabular-nums">
                {{ actual.locked_at ? formatDisplayDate(actual.locked_at) : '—' }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Locked By</span>
              <span class="kv-value">{{ getEmployeeRefById(actual.locked_by_employee_id)?.name || '—' }}</span>
            </div>
            <template v-if="actual.corrected_at">
              <div class="kv-item">
                <span class="kv-label">Corrected By</span>
                <span class="kv-value">{{ getEmployeeRefById(actual.corrected_by_employee_id)?.name || '—' }}</span>
              </div>
              <div class="kv-item">
                <span class="kv-label">Authorised By</span>
                <span class="kv-value">
                  {{ getEmployeeRefById(actual.correction_approved_by_employee_id)?.name || '—' }}
                </span>
              </div>
            </template>
          </div>
        </BaseCollapsible>

        <!-- Card 4: Comments (Collapsed by Default) -->
        <BaseCollapsible title="Comments" :default-open="false" radius="md">
          <div class="narratives-stack">
            <div class="kv-item">
              <span class="kv-label">Commentary</span>
              <span class="kv-value">{{ actual.commentary || '—' }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Problems</span>
              <span class="kv-value">{{ actual.problems || '—' }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Solutions</span>
              <span class="kv-value">{{ actual.solutions || '—' }}</span>
            </div>
          </div>
        </BaseCollapsible>

        <!-- Canonical Activity Log (Transparent #FAFAFA Canvas) -->
        <section class="activity-section">
          <div class="activity-header">
            <h3 class="activity-title">Activity Log</h3>
            <div class="activity-actions">
              <BaseDropdownMenu :items="activityFilterItems" align="right">
                <template #trigger="{ toggle }">
                  <AppButton variant="secondary-gray" size="md" :iconOnly="true" @click="toggle">
                    <Filter :size="16" />
                  </AppButton>
                </template>
              </BaseDropdownMenu>
              <BaseDropdownMenu :items="activityMoreItems" align="right">
                <template #trigger="{ toggle }">
                  <AppButton variant="secondary-gray" size="md" :iconOnly="true" @click="toggle">
                    <MoreVertical :size="16" />
                  </AppButton>
                </template>
              </BaseDropdownMenu>
            </div>
          </div>

          <div v-if="filteredActivityLogs.length === 0" class="activity-empty">
            No activity recorded yet.
          </div>

          <div v-else class="activity-timeline">
            <div v-for="(entry, idx) in filteredActivityLogs" :key="entry.id" class="activity-row">
              <div class="activity-track">
                <span class="activity-dot" :class="{ 'activity-dot--current': idx === 0 }"></span>
                <span
                  v-if="idx < filteredActivityLogs.length - 1"
                  class="activity-connector"
                ></span>
              </div>
              <p class="activity-text">
                {{ entry.actor }} {{ entry.action }} — {{ formatDisplayDate(entry.changed_at) }}
              </p>
            </div>
          </div>
        </section>
      </div>

      <!-- RIGHT APPROVAL WORKFLOW RAIL -->
      <ApprovalWorkflowRail
        v-model:collapsed="isRailCollapsed"
        v-model:resolution="resolution"
        v-model:remark="remark"
        :canDecide="canDecide"
        decisionTitle="Assurance Decision"
        decisionDescription="Verify source evidence and result accuracy before signing off."
        :resolutionOptions="resolutionOptions"
        resolutionPlaceholder="Select Resolution"
        :destructiveResolutions="['returned', 'rejected']"
        :resolutionError="decisionErrors.resolution"
        :remarkError="decisionErrors.remark"
        :statusSummary="railStatusSummary"
        stepsTitle="Sign-Off Steps"
        stepsSubtitle="Ordered measure validation and verification chain."
        :steps="approvalSteps"
        @submit="submitDecision"
      />
    </div>

    <!-- TOP-ANCHORED READING ENTRY / LOCKED CORRECTION MODAL -->
    <QuickCreateModal
      v-model:show="readingModal.open"
      :title="readingModal.isLockedCorrection ? 'Correct Result' : actual.actual_value === null ? 'Create Result' : 'Edit Result'"
      :save-label="!readingModal.isLockedCorrection && approvals.length > 0 ? 'Submit' : 'Save'"
      :show-expand-button="false"
      width="md"
      @save="saveReadingModal"
      @cancel="readingModal.open = false"
    >
      <div class="modal-form-stack">
        <BaseAlert
          v-if="readingModal.isLockedCorrection"
          type="subtle"
          status="warning"
          title="Locked Result Correction"
          :description="`Locked on ${formatDisplayDate(actual.locked_at || '')}. The old number stays in the activity log.`"
        >
          <template #title-badge>
            <BaseBadge color="warning" size="sm">Audit Tracked</BaseBadge>
          </template>
        </BaseAlert>

        <div class="modal-grid-2">
          <FormInput
            :model-value="`${getBucketLabel(actual.bucket)} (${formatDisplayDateRange(actual.bucket_start, actual.bucket_end)})`"
            label="Dates"
            disabled
          />
          <FormInput
            :model-value="formatMeasureNumeric(actual.target_value, meta.unit, meta.currency)"
            label="Target"
            disabled
          />
          <FormInput
            v-if="readingModal.isLockedCorrection"
            :model-value="formatMeasureNumeric(actual.actual_value, meta.unit, meta.currency)"
            label="Current Result"
            disabled
          />
          <FormInput
            v-model="readingModal.actual_value"
            type="number"
            :label="withUnit(readingModal.isLockedCorrection ? 'Corrected Result' : 'Result', meta.unit, meta.currency)"
            :error="readingModal.errors.actual_value"
            required
          />
        </div>

        <FormSelect
          v-if="readingModal.isLockedCorrection && needsAuthorisation"
          v-model="readingModal.approved_by_employee_id"
          label="Authorised By"
          placeholder="Select Approver"
          :options="approverOptions"
          :error="readingModal.errors.approved_by_employee_id"
          required
          :teleport="true"
        />

        <FormFileUpload
          v-if="meta.measure?.requires_evidence"
          v-model="readingModal.evidence"
          label="Evidence"
          size="sm"
          :error="readingModal.errors.evidence"
          :hide-dropzone-when-filled="false"
          required
        />

        <FormTextarea
          v-if="readingModal.isLockedCorrection"
          v-model="readingModal.correction_reason"
          label="Reason"
          :rows="2"
          :error="readingModal.errors.correction_reason"
          required
        />

        <FormTextarea
          v-model="readingModal.problems"
          label="Problems"
          :rows="2"
        />

        <FormTextarea
          v-model="readingModal.solutions"
          label="Solutions"
          :rows="2"
        />
      </div>
    </QuickCreateModal>
  </div>

  <div v-else class="detail-page">
    <AppBreadcrumb
      :items="[{ label: 'Measure Results', to: '/pms/measure-actuals' }, { label: 'Not Found' }]"
      :noMargin="true"
    />
    <section class="detail-card">
      <BaseAlert
        type="subtle"
        status="error"
        title="Result Not Found"
        description="The requested result does not exist or was deleted."
      />
    </section>
  </div>
</template>

<style scoped>
.detail-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  font-family: var(--qmt-font-family-sans);
}

.detail-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.top-bar-actions {
  display: flex;
  align-items: center;
  gap: 10px;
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

.detail-main-column {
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
  flex-wrap: wrap;
}

.table-count-note {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.hero-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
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
  line-height: 28px;
  color: var(--alias-color-text-secondary, #404040);
}

.hero-meta-row {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  color: var(--alias-color-text-tertiary, #737373);
}

.inline-entity-link {
  color: var(--alias-color-text-brand-primary, #0b529c);
  font-weight: 600;
  text-decoration: none;
}

.inline-entity-link:hover {
  text-decoration: underline;
}

.summary-boxes {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

.section-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  line-height: 24px;
  color: var(--alias-color-text-secondary, #404040);
}

.kv-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px 20px;
}

.narratives-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.kv-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.kv-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  line-height: 18px;
  color: var(--alias-color-text-tertiary, #737373);
}

.kv-value {
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  color: var(--alias-color-text-secondary, #404040);
}

.erp-table {
  width: 100%;
  border-collapse: collapse;
}

.erp-table th {
  height: 36px;
  padding: 8px 16px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  line-height: 18px;
  color: var(--alias-color-text-secondary, #404040);
  background-color: var(--alias-color-background-primary, #fafafa);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  text-align: left;
  white-space: nowrap;
}

.erp-table th:first-child,
.erp-table tbody td:first-child {
  padding-left: 24px;
}

.erp-table th:last-child,
.erp-table tbody td:last-child {
  padding-right: 24px;
}

.erp-table tbody td {
  padding: 12px 16px;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  color: var(--alias-color-text-secondary, #404040);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  vertical-align: middle;
  text-align: left;
}

.erp-table tbody tr:last-child td {
  border-bottom: none;
}

.empty-table-cell {
  text-align: center !important;
  padding: 28px 24px !important;
  color: var(--alias-color-text-tertiary, #737373) !important;
}

/* Canonical Transparent-Canvas Activity Log (Figma 10679:31692) */
.activity-section {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding-top: 4px;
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
  font-size: var(--qmt-font-size-lg, 16px);
  font-weight: 600;
  line-height: 24px;
  color: var(--alias-color-text-secondary, #404040);
}

.activity-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.activity-empty {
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
  border-radius: 50%;
  background: var(--alias-color-icon-tertiary, #737373);
  flex-shrink: 0;
}

.activity-dot--current {
  background: var(--alias-color-icon-secondary, #404040);
}

.activity-connector {
  width: 1px;
  flex: 1;
  min-height: 20px;
  margin-top: 8px;
  margin-bottom: 8px;
  background: var(--alias-color-border-subtle, #e5e5e5);
}

.activity-text {
  margin: 0;
  padding: 2px 0 18px;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  color: var(--alias-color-text-tertiary, #737373);
}

.activity-row:last-child .activity-text {
  padding-bottom: 0;
}

.modal-form-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.modal-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

@media (max-width: 1120px) {
  .detail-layout,
  .detail-layout.rail-collapsed {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 900px) {
  .kv-grid-3 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .summary-boxes,
  .kv-grid-3,
  .modal-grid-2 {
    grid-template-columns: 1fr;
  }
}
</style>
