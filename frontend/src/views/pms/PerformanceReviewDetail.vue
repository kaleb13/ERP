<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  FileText,
  Users,
  UserCheck,
  ClipboardCheck,
  CheckCircle2,
  Lock,
  Plus,
  Edit2,
  Printer,
  XCircle,
  MoreVertical,
  Filter,
  Check,
  Play,
  Trash2,
  AlertTriangle,
  ExternalLink
} from 'lucide-vue-next';
import { useToast } from '../../composables/useToast';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseAvatar from '../../components/common/ui/BaseAvatar.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseDrawer from '../../components/common/overlays/BaseDrawer.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import BaseTabs, { type TabItem } from '../../components/common/navigation/BaseTabs.vue';
import BaseTooltip from '../../components/common/ui/BaseTooltip.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import MetricCard from '../../components/common/ui/MetricCard.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import { formatDisplayDate, formatDisplayDateRange, todayIso } from '../../utils/dateFormat';
import { getEntityById } from './performancePeriodData';
import {
  employeeOption,
  scorecardsStore,
  scorecardMeasuresStore,
  pmsEmployeesCatalog,
  getEmployeeRefById,
  getPeriodRefById
} from './scorecardData';
import { progressReportsStore } from './progressReportData';
import {
  performanceReviewsStore,
  performanceReviewActionsStore,
  gapDomainOptions,
  reviewActionStateOptions,
  getCadenceRuleById,
  doesReviewRatePerformance,
  getExternalPartyById,
  resolveReviewScopeLabel,
  getReviewLevelLabel,
  getReviewLevelColor,
  getReviewCadenceLabel,
  getReviewStyleLabel,
  getReviewStateLabel,
  getReviewStateColor,
  getAttendanceLabel,
  getAttendanceColor,
  getGapDomainLabel,
  getGapDomainColor,
  getReviewActionStateLabel,
  getReviewActionStateColor,
  getReviewParticipants,
  getReviewEmployees,
  getReviewActions,
  getCarriedOverActions,
  type GapDomainType,
  type PerformanceReviewRecord,
  type PerformanceReviewParticipantRecord,
  type PerformanceReviewEmployeeRecord,
  type PerformanceReviewActionRecord
} from './performanceReviewData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();
const { confirmDelete } = useConfirmDelete();

const reviewId = computed(() => Number(route.params.id));
const review = computed<PerformanceReviewRecord | null>(
  () => performanceReviewsStore.value.find((r) => r.id === reviewId.value) || null
);

const entityRef = computed(() => (review.value ? getEntityById(review.value.entity_id) : null));
const periodRef = computed(() =>
  review.value ? getPeriodRefById(review.value.performance_period_id) : null
);
const ruleRef = computed(() =>
  review.value ? getCadenceRuleById(review.value.review_cadence_rule_id) : null
);
const ratesPerformance = computed(() =>
  review.value ? doesReviewRatePerformance(review.value) : false
);
const chairRef = computed(() =>
  review.value?.chair_employee_id ? getEmployeeRefById(review.value.chair_employee_id) : null
);
const approverRef = computed(() =>
  review.value?.approved_by_employee_id
    ? getEmployeeRefById(review.value.approved_by_employee_id)
    : null
);
const scorecardRef = computed(() =>
  review.value?.scorecard_id
    ? scorecardsStore.value.find((s) => s.id === review.value?.scorecard_id) || null
    : null
);
const previousReviewRef = computed(() =>
  review.value?.previous_review_id
    ? performanceReviewsStore.value.find((r) => r.id === review.value?.previous_review_id) || null
    : null
);

const participants = computed(() => (review.value ? getReviewParticipants(review.value.id) : []));
const reviewEmployees = computed(() => (review.value ? getReviewEmployees(review.value.id) : []));
const reviewActions = computed(() => (review.value ? getReviewActions(review.value.id) : []));
const carriedOverOpenActions = computed(() =>
  getCarriedOverActions(review.value?.previous_review_id || null)
);

const presentSignedCount = computed(
  () => participants.value.filter((p) => p.attendance === 'present' && Boolean(p.signed_at)).length
);
const openActionsCount = computed(
  () =>
    reviewActions.value.filter(
      (a) =>
        a.action_state === 'open' ||
        a.action_state === 'in_progress' ||
        a.action_state === 'overdue'
    ).length
);
const overdueActionsCount = computed(
  () => reviewActions.value.filter((a) => a.action_state === 'overdue').length
);

// ─── Top Bar Breadcrumb & Lifecycle Actions ──────────────────────────────────

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Performance Reviews', to: '/pms/reviews' },
  { label: review.value ? review.value.code : 'Review' }
]);

const canApproveMinutes = computed(
  () =>
    Boolean(
      review.value &&
        review.value.state === 'active' &&
        review.value.review_state === 'held' &&
        !review.value.approved_at
    )
);

const approveDisabledReason = computed(() => {
  if (!canApproveMinutes.value) return '';
  if (reviewActions.value.length === 0) {
    return 'Record at least one follow-up action before approving review minutes.';
  }
  return '';
});

function handleRecordHeld() {
  if (!review.value || review.value.review_state !== 'scheduled') return;
  const stamp = todayIso();
  review.value.review_state = 'held';
  review.value.held_at = stamp;
  review.value.logs.unshift({
    id: Date.now(),
    actor: chairRef.value?.name || 'Chair',
    action: `recorded performance review ${review.value.code} as Held.`,
    changed_at: stamp
  });
  toast.success(`${review.value.code} marked as Held.`);
}

function handleApproveMinutes() {
  if (!review.value || approveDisabledReason.value) return;
  const stamp = todayIso();
  review.value.approved_at = stamp;
  review.value.approved_by_employee_id = review.value.chair_employee_id || 202;
  review.value.logs.unshift({
    id: Date.now(),
    actor: chairRef.value?.name || 'Supervisor',
    action: `approved review minutes and locked ${review.value.code}.`,
    changed_at: stamp
  });
  toast.success(`Minutes approved for ${review.value.code}.`);
}

function handleCancelReview() {
  if (!review.value || review.value.review_state !== 'scheduled') return;
  const stamp = todayIso();
  review.value.review_state = 'cancelled';
  review.value.logs.unshift({
    id: Date.now(),
    actor: chairRef.value?.name || 'Chair',
    action: `cancelled scheduled sitting ${review.value.code}.`,
    changed_at: stamp
  });
  toast.warning(`${review.value.code} cancelled.`);
}

const topMenuItems = computed<DropdownMenuItem[]>(() => {
  if (!review.value) return [];
  const items: DropdownMenuItem[] = [];
  if (
    review.value.state === 'active' &&
    !review.value.approved_at &&
    review.value.review_state !== 'cancelled'
  ) {
    items.push({
      key: 'edit',
      label: 'Edit',
      icon: Edit2,
      onClick: () => router.push(`/pms/reviews/${review.value!.id}/edit`)
    });
  }
  items.push({
    key: 'print',
    label: 'Print',
    icon: Printer,
    onClick: () => window.print()
  });
  if (review.value.state === 'active' && review.value.review_state === 'scheduled') {
    items.push({ key: 'div-cancel', divider: true });
    items.push({
      key: 'cancel',
      label: 'Cancel',
      icon: XCircle,
      destructive: true,
      onClick: handleCancelReview
    });
  }
  return items;
});

// ─── Primary Rounded Pill Tabs ───────────────────────────────────────────────

type DetailTabId = 'minutes' | 'attendees' | 'employees' | 'actions';
const activeTab = ref<DetailTabId>('minutes');

const detailTabs = computed<TabItem[]>(() => [
  { id: 'minutes', label: 'Minutes', icon: FileText },
  { id: 'attendees', label: 'Attendees', icon: Users, count: participants.value.length },
  { id: 'employees', label: 'Employees', icon: UserCheck, count: reviewEmployees.value.length },
  {
    id: 'actions',
    label: 'Actions',
    icon: ClipboardCheck,
    count: reviewActions.value.length,
    countColor: overdueActionsCount.value > 0 ? 'warning' : undefined
  }
]);

watch(reviewId, () => {
  activeTab.value = 'minutes';
  showEmployeeDrawer.value = false;
  selectedEmployeeReview.value = null;
});

// ─── Participant Signature Action ────────────────────────────────────────────

function signParticipant(p: PerformanceReviewParticipantRecord) {
  if (!review.value || review.value.approved_at) return;
  const stamp = todayIso();
  p.signed_at = stamp;
  const name = p.party_id
    ? getExternalPartyById(p.party_id)?.name || 'External Member'
    : getEmployeeRefById(p.employee_id)?.name || 'Participant';
  review.value.logs.unshift({
    id: Date.now(),
    actor: name,
    action: `signed attendance sheet for ${review.value.code}.`,
    changed_at: stamp
  });
  toast.success(`${name} signed attendance.`);
}

// ─── Right Slide-Over Drawer: Employee Review Inspector ──────────────────────

const showEmployeeDrawer = ref(false);
const selectedEmployeeReview = ref<PerformanceReviewEmployeeRecord | null>(null);

function openEmployeeDrawer(row: PerformanceReviewEmployeeRecord) {
  selectedEmployeeReview.value = row;
  showEmployeeDrawer.value = true;
}

const selectedEmployeeMeta = computed(() => {
  const row = selectedEmployeeReview.value;
  if (!row) return null;
  const emp = getEmployeeRefById(row.employee_id);
  const sc = row.scorecard_id
    ? scorecardsStore.value.find((s) => s.id === row.scorecard_id) || null
    : null;
  const rep = row.progress_report_id
    ? progressReportsStore.value.find((r) => r.id === row.progress_report_id) || null
    : null;
  return { emp, sc, rep };
});

// ─── Tab 4 Quick Action Create Modal ─────────────────────────────────────────

const actionModal = reactive({
  open: false,
  description: '',
  gap_domain: '' as GapDomainType | '',
  responsible_employee_id: '',
  due_date: '',
  resources_needed: '',
  errors: {} as Record<string, string>
});

const entityEmployeesOptions = computed(() => {
  const entId = review.value?.entity_id;
  const list = entId
    ? pmsEmployeesCatalog.filter((e) => e.entity_id === entId)
    : pmsEmployeesCatalog;
  return list.map(employeeOption);
});

function openCreateActionModal() {
  actionModal.description = '';
  actionModal.gap_domain = '';
  actionModal.responsible_employee_id = '';
  actionModal.due_date = '';
  actionModal.resources_needed = '';
  actionModal.errors = {};
  actionModal.open = true;
}

function saveActionModal() {
  if (!review.value) return;
  const errs: Record<string, string> = {};
  if (!actionModal.description.trim()) errs.description = 'Enter the corrective action description.';
  if (!actionModal.responsible_employee_id) errs.responsible_employee_id = 'Select an owner.';
  if (!actionModal.due_date) errs.due_date = 'Select a due date.';
  actionModal.errors = errs;
  if (Object.keys(errs).length > 0) return;

  const newId =
    performanceReviewActionsStore.value.reduce((max, a) => (a.id > max ? a.id : max), 10) + 1;
  performanceReviewActionsStore.value.push({
    id: newId,
    entity_id: review.value.entity_id,
    performance_review_id: review.value.id,
    scorecard_measure_id: null,
    employee_id: null,
    gap_domain: (actionModal.gap_domain || null) as GapDomainType | null,
    description: actionModal.description.trim(),
    responsible_employee_id: Number(actionModal.responsible_employee_id),
    resources_needed: actionModal.resources_needed.trim() || null,
    due_date: actionModal.due_date,
    action_state: 'open',
    follow_up_review_id: null,
    closed_in_review_id: null,
    outcome: null,
    state: 'active'
  });

  const owner = getEmployeeRefById(Number(actionModal.responsible_employee_id));
  review.value.logs.unshift({
    id: Date.now(),
    actor: chairRef.value?.name || 'Chair',
    action: `added follow-up action "${actionModal.description.trim()}" assigned to ${owner?.name || 'owner'}.`,
    changed_at: todayIso()
  });

  actionModal.open = false;
  toast.success('Follow-up action added.');
}

function getActionRowMenu(act: PerformanceReviewActionRecord): DropdownMenuItem[] {
  const items: DropdownMenuItem[] = [];
  if (act.action_state !== 'done') {
    items.push({
      key: 'done',
      label: 'Mark Done',
      icon: Check,
      onClick: () => {
        act.action_state = 'done';
        act.closed_in_review_id = review.value?.id || null;
        toast.success('Action marked Done.');
      }
    });
  }
  if (act.action_state === 'open') {
    items.push({
      key: 'progress',
      label: 'Start Work',
      icon: Play,
      onClick: () => {
        act.action_state = 'in_progress';
        toast.info('Action moved to In Progress.');
      }
    });
  }
  if (!review.value?.approved_at) {
    if (items.length > 0) {
      items.push({ key: 'div-delete', divider: true });
    }
    items.push({
      key: 'delete',
      label: 'Delete',
      icon: Trash2,
      destructive: true,
      onClick: async () => {
        const ok = await confirmDelete({
          entityType: 'Review Action',
          entityName: act.description
        });
        if (!ok) return;
        performanceReviewActionsStore.value = performanceReviewActionsStore.value.filter(
          (x) => x.id !== act.id
        );
        toast.success('Action removed.');
      }
    });
  }
  return items;
}

// ─── Canonical Activity Log ──────────────────────────────────────────────────

const activityFilter = ref<'all' | 'latest'>('all');
const filteredActivityLogs = computed(() => {
  if (!review.value) return [];
  return activityFilter.value === 'latest' ? review.value.logs.slice(0, 1) : review.value.logs;
});

const activityFilterItems = computed<DropdownMenuItem[]>(() => [
  { key: 'all', label: 'All Events', onClick: () => (activityFilter.value = 'all') },
  { key: 'latest', label: 'Latest Only', onClick: () => (activityFilter.value = 'latest') }
]);

const activityMoreItems = computed<DropdownMenuItem[]>(() => [
  {
    key: 'reset',
    label: 'Reset Filter',
    onClick: () => {
      activityFilter.value = 'all';
    }
  }
]);

// Display helpers
function resolveParticipantDisplay(p: PerformanceReviewParticipantRecord) {
  if (p.party_id) {
    const party = getExternalPartyById(p.party_id);
    return {
      name: party?.name || `Party #${p.party_id}`,
      sub: party?.represents || 'External Representative',
      kind: 'External'
    };
  }
  const emp = getEmployeeRefById(p.employee_id);
  return {
    name: emp?.name || `Employee #${p.employee_id}`,
    sub: emp ? `${emp.code} · ${emp.title}` : 'Staff Member',
    kind: 'Employee'
  };
}

function getMeasureName(id: number | null): string {
  if (!id) return '—';
  return scorecardMeasuresStore.value.find((m) => m.id === id)?.name || 'Measure';
}
</script>

<template>
  <div v-if="review" class="detail-page">
    <!-- Transparent Canvas Top Bar -->
    <div class="detail-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <BaseBadge :color="getReviewStateColor(review.review_state)" size="sm">
            {{ getReviewStateLabel(review.review_state) }}
          </BaseBadge>
        </template>
      </AppBreadcrumb>

      <div class="top-bar-actions">
        <BaseDropdownMenu :items="topMenuItems" align="right">
          <template #trigger="{ toggle }">
            <AppButton
              variant="secondary-gray"
              size="md"
              :iconOnly="true"
              aria-label="Review options"
              @click="toggle"
            >
              <MoreVertical :size="16" />
            </AppButton>
          </template>
        </BaseDropdownMenu>

        <AppButton
          v-if="review.state === 'active' && review.review_state === 'scheduled'"
          variant="primary"
          size="md"
          @click="handleRecordHeld"
        >
          <template #icon-left><CheckCircle2 :size="14" /></template>
          Submit
        </AppButton>

        <BaseTooltip
          v-else-if="canApproveMinutes"
          :text="approveDisabledReason"
          :disabled="!approveDisabledReason"
        >
          <AppButton
            variant="primary"
            size="md"
            :disabled="Boolean(approveDisabledReason)"
            @click="handleApproveMinutes"
          >
            <template #icon-left><Lock :size="14" /></template>
            Approve Minutes
          </AppButton>
        </BaseTooltip>
      </div>
    </div>

    <!-- Card 1: Hero & Contained 4-KPI Workspace Card (Above-the-Metrics Rule) -->
    <section class="detail-card">
      <div class="hero-top">
        <BaseAvatar
          v-if="chairRef"
          :src="chairRef.avatar"
          :name="chairRef.name"
          size="lg"
          bordered
        />
        <div class="hero-block">
          <div class="hero-title-row">
            <h1 class="hero-title tabular-nums">{{ review.code }}</h1>
            <BaseBadge :color="getReviewLevelColor(review.review_level)" size="sm">
              {{ getReviewLevelLabel(review.review_level) }}
            </BaseBadge>
            <BaseBadge v-if="review.approved_at" color="success" size="sm">
              Minutes Approved
            </BaseBadge>
          </div>
          <div class="hero-meta-row">
            <span>Scope: {{ resolveReviewScopeLabel(review) }}</span>
            <span>{{ getReviewCadenceLabel(review.cadence) }}</span>
            <span class="tabular-nums">
              {{ formatDisplayDateRange(review.covers_from, review.covers_to) }}
            </span>
            <span v-if="periodRef">
              Period:
              <router-link :to="`/pms/periods/${periodRef.id}`" class="inline-entity-link">
                {{ periodRef.code }}
              </router-link>
            </span>
            <span v-if="scorecardRef">
              Scorecard:
              <router-link :to="`/pms/scorecards/${scorecardRef.id}`" class="inline-entity-link">
                {{ scorecardRef.code }}
              </router-link>
            </span>
            <span v-if="previousReviewRef">
              Previous:
              <router-link :to="`/pms/reviews/${previousReviewRef.id}`" class="inline-entity-link">
                {{ previousReviewRef.code }}
              </router-link>
            </span>
            <span v-if="chairRef">Chair: {{ chairRef.name }}</span>
          </div>
        </div>
      </div>

      <!-- Nested Alert 1: Cancelled -->
      <BaseAlert
        v-if="review.review_state === 'cancelled'"
        type="subtle"
        status="error"
        title="Sitting Cancelled"
        description="This review sitting was cancelled and will not rate individual employees or lock minutes."
      >
        <template #title-badge>
          <BaseBadge color="error" size="sm">Cancelled</BaseBadge>
        </template>
      </BaseAlert>

      <!-- Nested Alert 2: Carried-Over Open Actions from Previous Sitting -->
      <BaseAlert
        v-else-if="carriedOverOpenActions.length > 0 && previousReviewRef"
        type="subtle"
        status="info"
        title="Follow-Up Actions Carried Forward"
        :description="`${carriedOverOpenActions.length} unresolved action(s) from ${previousReviewRef.code} are queued for status check in this meeting.`"
      >
        <template #title-badge>
          <BaseBadge color="blue" size="sm">{{ carriedOverOpenActions.length }} Carried</BaseBadge>
        </template>
        <template #button>
          <AppButton
            variant="secondary-gray"
            size="md"
            @click="router.push(`/pms/reviews/${previousReviewRef.id}`)"
          >
            Open {{ previousReviewRef.code }}
            <template #icon-right><ExternalLink :size="14" /></template>
          </AppButton>
        </template>
      </BaseAlert>

      <!-- Nested 4-KPI Metrics Grid inside Top Workspace Card -->
      <div class="metrics-grid">
        <MetricCard
          label="Attendees"
          :value="`${presentSignedCount} / ${participants.length}`"
          subtext="Present & signed"
          :icon="Users"
          :show-menu="false"
        />
        <MetricCard
          label="Employees"
          :value="String(reviewEmployees.length)"
          :subtext="ratesPerformance ? 'Rated sitting (score enabled)' : 'Operational review only'"
          :icon="UserCheck"
          :show-menu="false"
        />
        <MetricCard
          label="Decisions"
          :value="String(reviewActions.length)"
          subtext="Follow-up actions logged"
          :icon="ClipboardCheck"
          :show-menu="false"
        />
        <MetricCard
          label="Open Actions"
          :value="String(openActionsCount)"
          subtext="Requiring follow-up verification"
          :icon="AlertTriangle"
          :show-menu="false"
        />
      </div>
    </section>

    <!-- Primary Rounded Pill Tabs -->
    <BaseTabs v-model="activeTab" :tabs="detailTabs" type="rounded" />

    <!-- TAB 1: MINUTES -->
    <div v-if="activeTab === 'minutes'" class="tab-stack">
      <section class="detail-card">
        <div class="minutes-grid">
          <div class="kv-item">
            <span class="kv-label">Summary</span>
            <p class="kv-paragraph">{{ review.summary || 'No meeting summary recorded yet.' }}</p>
          </div>
          <div class="kv-item">
            <span class="kv-label">Directions</span>
            <p class="kv-paragraph">{{ review.directions || 'No forward directions recorded yet.' }}</p>
          </div>
          <div class="kv-item">
            <span class="kv-label">Strengths</span>
            <p class="kv-paragraph">{{ review.strengths || '—' }}</p>
          </div>
          <div class="kv-item">
            <span class="kv-label">Gaps</span>
            <p class="kv-paragraph">{{ review.gaps || '—' }}</p>
          </div>
        </div>
      </section>

      <section v-if="carriedOverOpenActions.length > 0 && previousReviewRef" class="detail-card flush-table-card">
        <div class="table-card-header">
          <h3 class="section-title">Carried Actions ({{ previousReviewRef.code }})</h3>
          <span class="table-count-note tabular-nums">{{ carriedOverOpenActions.length }} pending</span>
        </div>

        <div class="table-scroll-x">
          <table class="erp-table">
            <thead>
              <tr>
                <th class="th-lead">Action</th>
                <th>Domain</th>
                <th>Owner</th>
                <th>Due Date</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="act in carriedOverOpenActions" :key="act.id">
                <td class="td-lead">
                  <div class="lead-text-stack">
                    <span class="cell-primary">{{ act.description }}</span>
                    <span class="cell-subtext">{{ getMeasureName(act.scorecard_measure_id) }}</span>
                  </div>
                </td>
                <td>
                  <BaseBadge v-if="act.gap_domain" :color="getGapDomainColor(act.gap_domain)" size="sm">
                    {{ getGapDomainLabel(act.gap_domain) }}
                  </BaseBadge>
                  <span v-else>—</span>
                </td>
                <td>{{ getEmployeeRefById(act.responsible_employee_id)?.name || '—' }}</td>
                <td class="tabular-nums">{{ formatDisplayDate(act.due_date) }}</td>
                <td>
                  <BaseBadge :color="getReviewActionStateColor(act.action_state)" size="sm">
                    {{ getReviewActionStateLabel(act.action_state) }}
                  </BaseBadge>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>

    <!-- TAB 2: ATTENDEES (PerformanceReviewParticipant) -->
    <section v-else-if="activeTab === 'attendees'" class="detail-card flush-table-card">
      <div class="table-card-header">
        <h3 class="section-title">Attendees & Signatures</h3>
        <span class="table-count-note tabular-nums">{{ participants.length }} participants</span>
      </div>

      <div class="table-scroll-x">
        <table class="erp-table">
          <thead>
            <tr>
              <th class="th-lead">Attendee</th>
              <th>Type</th>
              <th>Attendance</th>
              <th>Signature</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="p in participants" :key="p.id">
              <td class="td-lead">
                <div class="lead-text-stack">
                  <span class="cell-primary">{{ resolveParticipantDisplay(p).name }}</span>
                  <span class="cell-subtext">{{ resolveParticipantDisplay(p).sub }}</span>
                </div>
              </td>
              <td>{{ resolveParticipantDisplay(p).kind }}</td>
              <td>
                <BaseBadge :color="getAttendanceColor(p.attendance)" size="sm">
                  {{ getAttendanceLabel(p.attendance) }}
                </BaseBadge>
              </td>
              <td>
                <span v-if="p.signed_at" class="tabular-nums">
                  Signed {{ formatDisplayDate(p.signed_at) }}
                </span>
                <AppButton
                  v-else-if="p.attendance === 'present' && !review.approved_at && review.review_state !== 'cancelled'"
                  variant="secondary-gray"
                  size="md"
                  @click="signParticipant(p)"
                >
                  Sign
                </AppButton>
                <span v-else>—</span>
              </td>
            </tr>
            <tr v-if="participants.length === 0">
              <td colspan="4" class="empty-table-cell">
                No participants recorded for this sitting yet.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- TAB 3: EMPLOYEES (PerformanceReviewEmployee -> Right Slide-Over Inspector) -->
    <section v-else-if="activeTab === 'employees'" class="detail-card flush-table-card">
      <div class="table-card-header">
        <h3 class="section-title">Employee Reviews</h3>
        <span class="table-count-note">Click any row to inspect planned tasks, strengths, gaps, and comments</span>
      </div>

      <div class="table-scroll-x">
        <table class="erp-table">
          <thead>
            <tr>
              <th class="th-lead">Employee</th>
              <th>Tasks</th>
              <th>Strengths</th>
              <th>Gaps</th>
              <th>Score</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="row in reviewEmployees"
              :key="row.id"
              class="clickable-row"
              @click="openEmployeeDrawer(row)"
            >
              <td class="td-lead">
                <div class="lead-text-stack">
                  <span class="cell-primary">{{ getEmployeeRefById(row.employee_id)?.name || 'Employee' }}</span>
                  <span class="cell-subtext">{{ getEmployeeRefById(row.employee_id)?.title || '—' }}</span>
                </div>
              </td>
              <td class="tabular-nums">
                {{
                  row.planned_task_count !== null
                    ? `${row.completed_task_count ?? 0} / ${row.planned_task_count}`
                    : '—'
                }}
              </td>
              <td>{{ row.strengths || '—' }}</td>
              <td>{{ row.gaps || '—' }}</td>
              <td class="tabular-nums">
                {{
                  row.period_score !== null
                    ? `${row.period_score.toFixed(1)}%`
                    : ratesPerformance
                    ? 'Pending'
                    : 'Not Rated'
                }}
              </td>
            </tr>
            <tr v-if="reviewEmployees.length === 0">
              <td colspan="5" class="empty-table-cell">
                No individual employee discussions recorded for this sitting.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- TAB 4: ACTIONS (PerformanceReviewAction + QuickCreateModal) -->
    <section v-else-if="activeTab === 'actions'" class="detail-card flush-table-card">
      <div class="table-card-header">
        <h3 class="section-title">Review Actions</h3>
        <AppButton
          v-if="!review.approved_at && review.review_state !== 'cancelled'"
          variant="primary"
          size="md"
          @click="openCreateActionModal"
        >
          <template #icon-left><Plus :size="15" /></template>
          Create Action
        </AppButton>
      </div>

      <div class="table-scroll-x">
        <table class="erp-table">
          <thead>
            <tr>
              <th class="th-lead">Action</th>
              <th>Domain</th>
              <th>Owner</th>
              <th>Due Date</th>
              <th>Status</th>
              <th class="th-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="act in reviewActions" :key="act.id">
              <td class="td-lead">
                <div class="lead-text-stack">
                  <span class="cell-primary">{{ act.description }}</span>
                  <span class="cell-subtext">{{ act.resources_needed || getMeasureName(act.scorecard_measure_id) }}</span>
                </div>
              </td>
              <td>
                <BaseBadge v-if="act.gap_domain" :color="getGapDomainColor(act.gap_domain)" size="sm">
                  {{ getGapDomainLabel(act.gap_domain) }}
                </BaseBadge>
                <span v-else>—</span>
              </td>
              <td>{{ getEmployeeRefById(act.responsible_employee_id)?.name || '—' }}</td>
              <td class="tabular-nums">{{ formatDisplayDate(act.due_date) }}</td>
              <td>
                <BaseBadge :color="getReviewActionStateColor(act.action_state)" size="sm">
                  {{ getReviewActionStateLabel(act.action_state) }}
                </BaseBadge>
              </td>
              <td class="td-actions">
                <BaseDropdownMenu
                  v-if="getActionRowMenu(act).length > 0"
                  :items="getActionRowMenu(act)"
                  align="right"
                >
                  <template #trigger="{ toggle }">
                    <button
                      type="button"
                      class="btn-action-dots"
                      aria-label="Action options"
                      @click="toggle"
                    >
                      <MoreVertical :size="18" />
                    </button>
                  </template>
                </BaseDropdownMenu>
                <span v-else>—</span>
              </td>
            </tr>
            <tr v-if="reviewActions.length === 0">
              <td colspan="6" class="empty-table-cell">
                No corrective or follow-up actions recorded yet.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- Collapsed Metadata Card (Zero #header-right text) -->
    <BaseCollapsible title="Details" :default-open="false" radius="md">
      <div class="kv-grid-3">
        <div class="kv-item">
          <span class="kv-label">Entity</span>
          <span class="kv-value">{{ entityRef?.name || '—' }}</span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Cadence Rule</span>
          <span class="kv-value">{{ ruleRef ? `${ruleRef.name} (${ruleRef.code})` : 'Ad-Hoc' }}</span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Style</span>
          <span class="kv-value">{{ getReviewStyleLabel(review.style) }}</span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Scheduled</span>
          <span class="kv-value tabular-nums">{{ formatDisplayDate(review.scheduled_at) }}</span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Held</span>
          <span class="kv-value tabular-nums">
            {{ review.held_at ? formatDisplayDate(review.held_at) : 'Pending' }}
          </span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Minutes Approval</span>
          <span class="kv-value">
            {{
              review.approved_at
                ? `${approverRef?.name || 'Approved'} · ${formatDisplayDate(review.approved_at)}`
                : 'Awaiting Approval'
            }}
          </span>
        </div>
      </div>
    </BaseCollapsible>

    <!-- Canonical Transparent-Canvas Activity Log -->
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

    <!-- RIGHT SLIDE-OVER EMPLOYEE REVIEW INSPECTOR DRAWER -->
    <BaseDrawer
      v-model:show="showEmployeeDrawer"
      position="right"
      width="680px"
      :title="selectedEmployeeMeta?.emp?.name || 'Employee Review'"
      :subtitle="selectedEmployeeMeta?.emp?.title || ''"
    >
      <template v-if="selectedEmployeeReview" #badge>
        <BaseBadge
          :color="selectedEmployeeReview.period_score !== null ? 'primary' : 'blue'"
          size="sm"
        >
          {{
            selectedEmployeeReview.period_score !== null
              ? `Score ${selectedEmployeeReview.period_score.toFixed(1)}%`
              : 'Reviewed'
          }}
        </BaseBadge>
      </template>

      <div v-if="selectedEmployeeReview" class="drawer-stack">
        <section class="detail-card">
          <div class="minutes-grid">
            <div class="kv-item">
              <span class="kv-label">Tasks</span>
              <span class="kv-value tabular-nums">
                {{
                  selectedEmployeeReview.planned_task_count !== null
                    ? `${selectedEmployeeReview.completed_task_count ?? 0} / ${selectedEmployeeReview.planned_task_count} completed`
                    : '—'
                }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Period Score</span>
              <span class="kv-value tabular-nums">
                {{
                  selectedEmployeeReview.period_score !== null
                    ? `${selectedEmployeeReview.period_score.toFixed(1)}%`
                    : 'Not Rated'
                }}
              </span>
            </div>
            <div class="kv-item kv-span-2">
              <span class="kv-label">Planned Summary</span>
              <p class="kv-paragraph">{{ selectedEmployeeReview.planned_summary || '—' }}</p>
            </div>
            <div class="kv-item kv-span-2">
              <span class="kv-label">Accomplished Summary</span>
              <p class="kv-paragraph">{{ selectedEmployeeReview.accomplished_summary || '—' }}</p>
            </div>
            <div class="kv-item">
              <span class="kv-label">Strengths</span>
              <p class="kv-paragraph">{{ selectedEmployeeReview.strengths || '—' }}</p>
            </div>
            <div class="kv-item">
              <span class="kv-label">Gaps</span>
              <p class="kv-paragraph">{{ selectedEmployeeReview.gaps || '—' }}</p>
            </div>
            <div class="kv-item">
              <span class="kv-label">Team Comment</span>
              <p class="kv-paragraph">{{ selectedEmployeeReview.team_comment || '—' }}</p>
            </div>
            <div class="kv-item">
              <span class="kv-label">Supervisor Comment</span>
              <p class="kv-paragraph">{{ selectedEmployeeReview.supervisor_comment || '—' }}</p>
            </div>
          </div>
        </section>

        <BaseCollapsible title="References" :default-open="false" radius="md">
          <div class="minutes-grid">
            <div class="kv-item">
              <span class="kv-label">Scorecard</span>
              <router-link
                v-if="selectedEmployeeMeta?.sc"
                :to="`/pms/scorecards/${selectedEmployeeMeta.sc.id}`"
                class="inline-entity-link"
              >
                {{ selectedEmployeeMeta.sc.code }} — {{ selectedEmployeeMeta.sc.name }}
              </router-link>
              <span v-else class="kv-value">—</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Progress Report</span>
              <router-link
                v-if="selectedEmployeeMeta?.rep"
                :to="`/pms/progress-reports/${selectedEmployeeMeta.rep.id}`"
                class="inline-entity-link"
              >
                {{ selectedEmployeeMeta.rep.code }}
              </router-link>
              <span v-else class="kv-value">—</span>
            </div>
          </div>
        </BaseCollapsible>
      </div>
    </BaseDrawer>

    <!-- TOP-ANCHORED QUICK ACTION CREATE MODAL -->
    <QuickCreateModal
      v-model:show="actionModal.open"
      title="Create Action"
      save-label="Save"
      :show-expand-button="false"
      width="md"
      @save="saveActionModal"
      @cancel="actionModal.open = false"
    >
      <div class="modal-form-stack">
        <FormTextarea
          v-model="actionModal.description"
          label="Action"
          :rows="2"
          :error="actionModal.errors.description"
          required
        />

        <div class="modal-grid-2">
          <FormSelect
            v-model="actionModal.gap_domain"
            label="Domain"
            placeholder="Select Domain"
            :options="gapDomainOptions"
            :clearable="true"
            :teleport="true"
          />

          <FormSelect
            v-model="actionModal.responsible_employee_id"
            label="Owner"
            placeholder="Select Employee"
            :options="entityEmployeesOptions"
            :error="actionModal.errors.responsible_employee_id"
            required
            :teleport="true"
          />

          <FormInput
            v-model="actionModal.due_date"
            type="date"
            label="Due Date"
            :error="actionModal.errors.due_date"
            required
          />
        </div>

        <FormTextarea
          v-model="actionModal.resources_needed"
          label="Resources"
          :rows="2"
        />
      </div>
    </QuickCreateModal>
  </div>

  <div v-else class="detail-page">
    <AppBreadcrumb
      :items="[{ label: 'Performance Reviews', to: '/pms/reviews' }, { label: 'Not Found' }]"
      :noMargin="true"
    />
    <section class="detail-card">
      <BaseAlert
        type="subtle"
        status="error"
        title="Review Not Found"
        description="The requested performance review sitting does not exist or was deleted."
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
  gap: 8px;
}

.tab-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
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

.hero-top {
  display: flex;
  align-items: center;
  gap: 16px;
}

.hero-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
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
  gap: 8px 16px;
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

.metrics-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}

.section-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  line-height: 24px;
  color: var(--alias-color-text-secondary, #404040);
}

.minutes-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px 24px;
}

.kv-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px 20px;
}

.kv-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.kv-span-2 {
  grid-column: span 2;
}

.kv-label {
  font-size: var(--qmt-font-size-xs, 11px);
  line-height: 18px;
  color: var(--alias-color-text-tertiary, #737373);
}

.kv-value {
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.kv-paragraph {
  margin: 0;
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

.erp-table th.th-lead {
  padding-left: 24px;
}

.erp-table th.th-actions {
  width: 80px;
  text-align: center;
  padding-right: 24px;
}

.erp-table tbody td {
  padding: 12px 16px;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  color: var(--alias-color-text-secondary, #404040);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  text-align: left;
  vertical-align: middle;
}

.erp-table tbody tr:last-child td {
  border-bottom: none;
}

.erp-table tbody td.td-lead {
  padding-left: 24px;
}

.erp-table tbody td.td-actions {
  text-align: center;
  padding-right: 24px;
}

.clickable-row {
  cursor: pointer;
  transition: background-color 0.14s ease;
}

.clickable-row:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.lead-text-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.cell-primary {
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.cell-subtext {
  font-size: var(--qmt-font-size-xs, 11px);
  line-height: 18px;
  color: var(--alias-color-text-tertiary, #737373);
}

.btn-action-dots {
  width: 32px;
  height: 32px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--alias-color-icon-tertiary, #737373);
  cursor: pointer;
}

.empty-table-cell {
  text-align: center !important;
  padding: 28px 24px !important;
  color: var(--alias-color-text-tertiary, #737373) !important;
}

.drawer-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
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

.activity-section {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding-top: 4px;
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
  line-height: 24px;
  font-weight: 600;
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
  padding-top: 9px;
}

.activity-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background-color: var(--alias-color-icon-tertiary, #737373);
  flex-shrink: 0;
}

.activity-dot--current {
  background-color: var(--alias-color-icon-secondary, #404040);
}

.activity-connector {
  width: 1px;
  flex: 1;
  min-height: 20px;
  margin-top: 8px;
  margin-bottom: -1px;
  background-color: var(--alias-color-border-subtle, #e5e5e5);
}

.activity-text {
  margin: 0;
  padding-bottom: 18px;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  color: var(--alias-color-text-tertiary, #737373);
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

@media (max-width: 1120px) {
  .metrics-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 720px) {
  .metrics-grid,
  .minutes-grid,
  .kv-grid-3,
  .modal-grid-2 {
    grid-template-columns: 1fr;
  }

  .kv-span-2 {
    grid-column: span 1;
  }
}
</style>
