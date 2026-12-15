<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  MoreVertical,
  ArrowRight,
  Lock,
  Edit2,
  ExternalLink,
  Check,
  X,
  Filter,
  Copy,
  Printer
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/AppBreadcrumb.vue';
import AppButton from '../../components/AppButton.vue';
import ApprovalWorkflowRail, {
  type ApprovalResolutionOption,
  type ApprovalStatusSummary,
  type ApprovalWorkflowStep
} from '../../components/ApprovalWorkflowRail.vue';
import BaseAlert from '../../components/BaseAlert.vue';
import BaseBadge from '../../components/BaseBadge.vue';
import BaseCollapsible from '../../components/BaseCollapsible.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/BaseDropdownMenu.vue';
import BaseTooltip from '../../components/BaseTooltip.vue';
import FormInput from '../../components/FormInput.vue';
import FormSelect from '../../components/FormSelect.vue';
import FormTextarea from '../../components/FormTextarea.vue';
import QuickCreateModal from '../../components/QuickCreateModal.vue';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import { useToast } from '../../composables/useToast';
import { formatDisplayDate, formatDisplayDateRange, todayIso } from '../../utils/dateFormat';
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
  scorecardMeasureActualsStore,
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
const approvals = computed(() => (actual.value ? getActualApprovals(actual.value.id) : []));

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Measure Actuals', to: '/pms/measure-actuals' },
  { label: actual.value ? actual.value.code : 'Reading' }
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

const showSubmitCta = computed(() => {
  if (!actual.value || actual.value.state !== 'active' || actual.value.locked_at) return false;
  return (
    actual.value.data_state === 'missing' ||
    actual.value.data_state === 'provisional' ||
    actual.value.assurance_state === 'returned'
  );
});

const showLockCta = computed(() => {
  if (!actual.value || actual.value.state !== 'active' || actual.value.locked_at) return false;
  return (
    actual.value.assurance_state === 'accepted' ||
    (actual.value.assurance_state === 'not_required' && actual.value.data_state === 'final')
  );
});

const submitDisabledReason = computed(() => {
  if (!actual.value) return '';
  if (actual.value.actual_value === null) {
    return 'Enter the bucket reading before submitting for assurance sign-off.';
  }
  return '';
});

function handleSubmitReading() {
  if (!actual.value) return;
  if (actual.value.actual_value === null) {
    openReadingModal(false);
    return;
  }
  if (approvals.value.length === 0) {
    actual.value.data_state = 'final';
    actual.value.assurance_state = 'not_required';
  } else {
    actual.value.data_state = 'provisional';
    actual.value.assurance_state = 'pending';
    approvals.value.forEach((step) => {
      step.decision = 'pending';
      step.outcome = null;
      step.acted_at = null;
      step.acted_by_employee_id = null;
    });
  }
  actual.value.activity_log.unshift({
    id: Date.now(),
    actor: 'Selamawit Kebede',
    action: `submitted ${actual.value.code} (${actual.value.actual_value}) for sign-off.`,
    changed_at: todayIso()
  });
  toast.success(`${actual.value.code} submitted.`);
}

function handleLockReading() {
  if (!actual.value) return;
  actual.value.locked_at = todayIso();
  actual.value.locked_by_employee_id = 201;
  actual.value.data_state = 'final';
  actual.value.activity_log.unshift({
    id: Date.now(),
    actor: 'Girma Bekele',
    action: `locked reading ${actual.value.code} as final.`,
    changed_at: todayIso()
  });
  toast.success(`${actual.value.code} locked.`);
}

async function handleToggleState() {
  if (!actual.value) return;
  const label = `${actual.value.code} — ${meta.value?.measureName || 'Reading'}`;
  if (actual.value.state === 'active') {
    const ok = await confirmDeactivate({ entityType: 'Measure Actual', entityName: label });
    if (!ok) return;
    actual.value.state = 'inactive';
    toast.success(`${actual.value.code} deactivated.`);
  } else {
    const ok = await confirmActivate({ entityType: 'Measure Actual', entityName: label });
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

watch(isRailCollapsed, (collapsed) => {
  toast.info(collapsed ? 'Focus mode enabled.' : 'Approval sidebar expanded.');
});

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
      subtitle: holder ? `${holder.name} · ${holder.title}` : 'Assigned Sign-Off',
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
      sectionDescription: 'This measure records readings directly without an approval chain.',
      sealHeading: 'Direct Reading'
    };
  }

  if (actual.value.assurance_state === 'returned') {
    return {
      variant: 'returned',
      sectionTitle: 'Returned to Collector',
      sectionDescription: 'Update the reading and resubmit to restart sign-off.',
      sealHeading: 'Returned for Revision',
      signatoryName: lastActor?.name,
      signatoryRole: lastActor?.title,
      quote: lastActed?.note || undefined
    };
  }

  if (actual.value.assurance_state === 'rejected') {
    return {
      variant: 'rejected',
      sectionTitle: 'Reading Rejected',
      sectionDescription: 'This reading did not pass assurance verification.',
      sealHeading: 'Rejected',
      signatoryName: lastActor?.name,
      signatoryRole: lastActor?.title,
      quote: lastActed?.note || undefined
    };
  }

  return {
    variant: 'waiting',
    sectionTitle: 'Awaiting Reading Entry',
    sectionDescription: 'Key the bucket reading before validators can sign off.'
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
  const actor = getEmployeeRefById(step.assigned_employee_id);

  if (resolution.value === 'accepted') {
    step.outcome = 'accepted';
    step.decision = getRoleApprovalDecision(step.role);
    step.acted_by_employee_id = step.assigned_employee_id;
    step.acted_at = stamp;
    step.note = remark.value.trim() || step.note;

    const remaining = approvals.value.some((s) => s.decision === 'pending');
    if (remaining) {
      actual.value.assurance_state = 'in_progress';
      actual.value.activity_log.unshift({
        id: Date.now(),
        actor: actor?.name || 'Validator',
        action: `${step.decision} reading ${actual.value.code} and forwarded to next step.`,
        changed_at: stamp
      });
    } else {
      actual.value.assurance_state = 'accepted';
      actual.value.data_state = 'final';
      actual.value.locked_at = stamp;
      actual.value.locked_by_employee_id = step.assigned_employee_id;
      actual.value.activity_log.unshift({
        id: Date.now(),
        actor: actor?.name || 'Verifier',
        action: `${step.decision} and locked final reading ${actual.value.code}.`,
        changed_at: stamp
      });
    }
    toast.success(`Reading ${step.decision}.`);
  } else {
    const isReturn = resolution.value === 'returned';
    step.outcome = isReturn ? 'returned' : 'rejected';
    step.decision = isReturn ? 'returned' : 'rejected';
    step.acted_by_employee_id = step.assigned_employee_id;
    step.acted_at = stamp;
    step.note = remark.value.trim();

    actual.value.assurance_state = isReturn ? 'returned' : 'rejected';
    actual.value.activity_log.unshift({
      id: Date.now(),
      actor: actor?.name || 'Reviewer',
      action: `${isReturn ? 'returned' : 'rejected'} ${actual.value.code}: ${remark.value.trim()}`,
      changed_at: stamp
    });
    toast.warning(isReturn ? 'Reading returned to collector.' : 'Reading rejected.');
  }

  resolution.value = '';
  remark.value = '';
}

// ─── Enter / Update / Locked Correction Modal ───────────────────────────────

const approverOptions = computed(() =>
  pmsEmployeesCatalog
    .filter((e) => !actual.value || e.entity_id === actual.value.entity_id)
    .map((e) => ({ value: String(e.id), label: e.name }))
);

const readingModal = reactive({
  open: false,
  isLockedCorrection: false,
  actual_value: '',
  problems: '',
  solutions: '',
  correction_reason: '',
  approved_by_employee_id: '',
  errors: {
    actual_value: '',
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
  readingModal.approved_by_employee_id = '';
  readingModal.errors.actual_value = '';
  readingModal.errors.correction_reason = '';
  readingModal.errors.approved_by_employee_id = '';
  readingModal.open = true;
}

onMounted(() => {
  if (route.query.correct === '1' && actual.value?.locked_at) {
    openReadingModal(true);
  }
});

function saveReadingModal() {
  if (!actual.value || !meta.value) return;
  readingModal.errors.actual_value = '';
  readingModal.errors.correction_reason = '';
  readingModal.errors.approved_by_employee_id = '';

  if (readingModal.actual_value === '' || Number.isNaN(Number(readingModal.actual_value))) {
    readingModal.errors.actual_value = 'Enter a numeric actual value.';
    return;
  }
  if (readingModal.isLockedCorrection && !readingModal.approved_by_employee_id) {
    readingModal.errors.approved_by_employee_id = 'Select authorizing approver.';
    return;
  }
  if (readingModal.isLockedCorrection && !readingModal.correction_reason.trim()) {
    readingModal.errors.correction_reason = 'Enter the reason for correcting a locked reading.';
    return;
  }

  const prevValue = actual.value.actual_value;
  const nextValue = Number(readingModal.actual_value);
  const pct = computeMeasureAchievementPercent(
    nextValue,
    actual.value.target_value,
    meta.value.polarity
  );
  const fwId = getFrameworkIdForScorecard(actual.value.scorecard_id);
  const band = resolveStatusBand(fwId, pct);

  actual.value.actual_value = nextValue;
  actual.value.achievement_percent = pct;
  actual.value.status_band_id = band?.id ?? null;
  actual.value.problems = readingModal.problems.trim() || null;
  actual.value.solutions = readingModal.solutions.trim() || null;

  const stamp = todayIso();
  if (readingModal.isLockedCorrection) {
    const authEmp = getEmployeeRefById(Number(readingModal.approved_by_employee_id));
    actual.value.data_state = 'corrected';
    actual.value.correction_reason = readingModal.correction_reason.trim();
    actual.value.corrected_by_employee_id = 202;
    actual.value.correction_approved_by_employee_id = Number(
      readingModal.approved_by_employee_id
    );
    actual.value.corrected_at = stamp;
    actual.value.activity_log.unshift({
      id: Date.now(),
      actor: 'Tigist Alemu',
      action: `corrected locked reading from ${prevValue ?? '—'} to ${nextValue} (authorised by ${authEmp?.name || 'Approver'}).`,
      changed_at: stamp
    });
    toast.success('Locked reading corrected and logged.');
  } else {
    actual.value.data_state = approvals.value.length > 0 ? 'provisional' : 'final';
    actual.value.entered_at = stamp;
    if (!actual.value.entered_by_employee_id) {
      actual.value.entered_by_employee_id = 204;
    }
    if (actual.value.assurance_state === 'returned') {
      actual.value.assurance_state = 'pending';
      approvals.value.forEach((step) => {
        step.decision = 'pending';
        step.outcome = null;
        step.acted_at = null;
        step.acted_by_employee_id = null;
      });
    }
    actual.value.activity_log.unshift({
      id: Date.now(),
      actor: 'Selamawit Kebede',
      action: `recorded ${actual.value.code} reading at ${nextValue}.`,
      changed_at: stamp
    });
    toast.success('Reading updated.');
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
            <AppButton variant="secondary-gray" size="sm" :iconOnly="true" @click="toggle">
              <MoreVertical :size="16" />
            </AppButton>
          </template>
        </BaseDropdownMenu>

        <BaseTooltip v-if="showSubmitCta && submitDisabledReason" :text="submitDisabledReason">
          <AppButton variant="primary" size="sm" disabled>
            <span>Submit Reading</span>
            <ArrowRight :size="15" />
          </AppButton>
        </BaseTooltip>

        <AppButton
          v-else-if="showSubmitCta"
          variant="primary"
          size="sm"
          @click="handleSubmitReading"
        >
          <span>Submit Reading</span>
          <ArrowRight :size="15" />
        </AppButton>

        <AppButton
          v-else-if="showLockCta"
          variant="primary"
          size="sm"
          @click="handleLockReading"
        >
          <Lock :size="15" />
          <span>Lock Reading</span>
        </AppButton>
      </div>
    </div>

    <!-- Archetype 1 Split Layout: Left Dossier + Right ApprovalWorkflowRail -->
    <div class="detail-layout" :class="{ 'rail-collapsed': isRailCollapsed }">
      <div class="detail-main-column">
        <!-- Card 1: Measure Reading Hero & 4-Box Summary -->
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
            title="Reading Missing"
            description="No actual value has been keyed for this bucket yet. Record the reading to begin assurance sign-off."
          >
            <template #button>
              <AppButton variant="secondary-gray" size="sm" @click="openReadingModal(false)">
                Enter Reading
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
              <AppButton variant="secondary-gray" size="sm" @click="openReadingModal(false)">
                Update Reading
              </AppButton>
            </template>
          </BaseAlert>

          <BaseAlert
            v-else-if="actual.data_state === 'corrected' && actual.correction_reason"
            type="subtle"
            status="info"
            title="Locked Reading Corrected"
            :description="`${actual.correction_reason} — Authorised ${actual.corrected_at ? formatDisplayDate(actual.corrected_at) : ''}`"
          >
            <template #title-badge>
              <BaseBadge color="purple" size="sm">Corrected</BaseBadge>
            </template>
          </BaseAlert>

          <div class="summary-boxes-4">
            <div class="summary-box">
              <span class="kv-label">Target</span>
              <span class="summary-box-val tabular-nums">
                {{ formatMeasureNumeric(actual.target_value, meta.unit) }}
              </span>
            </div>
            <div class="summary-box">
              <span class="kv-label">Actual</span>
              <span class="summary-box-val tabular-nums">
                {{ formatMeasureNumeric(actual.actual_value, meta.unit) }}
              </span>
            </div>
            <div class="summary-box">
              <span class="kv-label">Achievement</span>
              <span class="summary-box-val tabular-nums">
                {{ actual.achievement_percent !== null ? `${actual.achievement_percent.toFixed(1)}%` : '—' }}
              </span>
            </div>
            <div class="summary-box">
              <span class="kv-label">Band</span>
              <BaseBadge v-if="statusBand" :color="statusBand.badge_color" size="sm">
                {{ statusBand.name }}
              </BaseBadge>
              <span v-else class="summary-box-val">—</span>
            </div>
          </div>
        </section>

        <!-- Card 2: Sign-Off Chain (Flush Table Card) -->
        <section class="detail-card flush-table-card">
          <div class="table-card-header">
            <h3 class="section-title">Sign-Off Chain</h3>
            <span class="table-count-note">{{ approvals.length }} Steps</span>
          </div>

          <table class="erp-table">
            <thead>
              <tr>
                <th>Step</th>
                <th>Role</th>
                <th>Assignee</th>
                <th>Decision</th>
                <th>Acted At</th>
                <th>Note</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="step in approvals" :key="step.id">
                <td class="tabular-nums">{{ step.order }}</td>
                <td>{{ getSignoffRoleLabel(step.role) }}</td>
                <td>
                  {{
                    getEmployeeRefById(step.acted_by_employee_id || step.assigned_employee_id)?.name || '—'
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
                  No sign-off steps required for this measure reading.
                </td>
              </tr>
            </tbody>
          </table>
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
              <span class="kv-label">Bucket</span>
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
          </div>
        </BaseCollapsible>

        <!-- Card 4: Narratives (Collapsed by Default) -->
        <BaseCollapsible title="Narratives" :default-open="false" radius="md">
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
        decisionDescription="Verify source evidence and reading accuracy before signing off."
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
      :title="readingModal.isLockedCorrection ? 'Correct Reading' : 'Record Reading'"
      save-label="Save"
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
          title="Locked Reading Correction"
          :description="`Locked on ${formatDisplayDate(actual.locked_at || '')}. Changing this figure preserves the audit trail and requires authorisation.`"
        >
          <template #title-badge>
            <BaseBadge color="warning" size="sm">Audit Tracked</BaseBadge>
          </template>
        </BaseAlert>

        <div class="modal-grid-2">
          <FormInput
            :model-value="`${getBucketLabel(actual.bucket)} (${formatDisplayDateRange(actual.bucket_start, actual.bucket_end)})`"
            label="Window"
            disabled
          />
          <FormInput
            :model-value="formatMeasureNumeric(actual.target_value, meta.unit)"
            label="Target"
            disabled
          />
          <FormInput
            v-if="readingModal.isLockedCorrection"
            :model-value="formatMeasureNumeric(actual.actual_value, meta.unit)"
            label="Current Actual"
            disabled
          />
          <FormInput
            v-model="readingModal.actual_value"
            type="number"
            :label="readingModal.isLockedCorrection ? 'Corrected Actual' : 'Actual'"
            :error="readingModal.errors.actual_value"
            required
          />
        </div>

        <FormSelect
          v-if="readingModal.isLockedCorrection"
          v-model="readingModal.approved_by_employee_id"
          label="Authorised By"
          placeholder="Select Approver"
          :options="approverOptions"
          :error="readingModal.errors.approved_by_employee_id"
          required
          :teleport="true"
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
      :items="[{ label: 'Measure Actuals', to: '/pms/measure-actuals' }, { label: 'Not Found' }]"
      :noMargin="true"
    />
    <section class="detail-card">
      <BaseAlert
        type="subtle"
        status="error"
        title="Reading Not Found"
        description="The requested measure actual record does not exist or was deleted."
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
  grid-template-columns: minmax(0, 1fr) 360px;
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
  font-size: var(--qmt-font-size-xs, 12px);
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
  font-size: var(--qmt-font-size-lg, 18px);
  font-weight: 600;
  line-height: 28px;
  color: var(--alias-color-text-secondary, #404040);
}

.hero-meta-row {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  font-size: var(--qmt-font-size-sm, 14px);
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

.summary-boxes-4 {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}

.summary-box {
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
}

.summary-box-val {
  font-size: var(--qmt-font-size-md, 16px);
  font-weight: 600;
  line-height: 24px;
  color: var(--alias-color-text-secondary, #404040);
}

.section-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 16px);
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
  font-size: var(--qmt-font-size-xs, 12px);
  font-weight: 500;
  line-height: 18px;
  color: var(--alias-color-text-tertiary, #737373);
}

.kv-value {
  font-size: var(--qmt-font-size-sm, 14px);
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
  font-size: var(--qmt-font-size-xs, 12px);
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
  font-size: var(--qmt-font-size-sm, 14px);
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
  font-size: var(--qmt-font-size-xl, 20px);
  font-weight: 600;
  line-height: 30px;
  color: var(--alias-color-text-secondary, #404040);
}

.activity-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.activity-empty {
  font-size: var(--qmt-font-size-sm, 14px);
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
  font-size: var(--qmt-font-size-md, 16px);
  line-height: 24px;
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
  .summary-boxes-4 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .kv-grid-3 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .summary-boxes-4,
  .kv-grid-3,
  .modal-grid-2 {
    grid-template-columns: 1fr;
  }
}
</style>
