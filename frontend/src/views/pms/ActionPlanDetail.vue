<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  CalendarRange,
  Users,
  MoreVertical,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  X,
  Printer,
  Filter,
  Copy,
  Check
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseAvatar from '../../components/common/ui/BaseAvatar.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import BaseTabs, { type TabItem } from '../../components/common/navigation/BaseTabs.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import { useToast } from '../../composables/useToast';
import { formatDisplayDate, formatDisplayDateRange } from '../../utils/dateFormat';
import {
  scorecardsStore,
  measureUnitOptions,
  measurePolarityOptions,
  measureScoringOptions,
  getEmployeeRefById
} from './scorecardData';
import {
  scorecardActivitiesStore,
  getActivityGroupLabel,
  getActivityGroupColor,
  getActivityStateLabel,
  getActivityStateColor,
  getActivityRoleLabel,
  getActivityRoleColor,
  getBucketLabel,
  resolveActivityAnchorDisplay,
  resolveActivityOwnerLabel,
  resolveAssignmentPartyDisplay,
  getActivityAssignments,
  getActivityTargets,
  computeActivityCumulativeActual,
  computeActivityProgressPercent,
  getMeasureRefName,
  type ActivityState,
  type ScorecardActivityTargetRecord
} from './actionPlanData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const activityId = computed(() => Number(route.params.id));
const activity = computed(
  () => scorecardActivitiesStore.value.find((a) => a.id === activityId.value) || null
);

const scorecard = computed(() =>
  activity.value
    ? scorecardsStore.value.find((s) => s.id === activity.value?.scorecard_id) || null
    : null
);

const anchorDisplay = computed(() =>
  activity.value ? resolveActivityAnchorDisplay(activity.value) : null
);

const parentActivity = computed(() =>
  activity.value?.parent_id
    ? scorecardActivitiesStore.value.find((a) => a.id === activity.value?.parent_id) || null
    : null
);

const carriedFromActivity = computed(() =>
  activity.value?.carried_from_activity_id
    ? scorecardActivitiesStore.value.find(
        (a) => a.id === activity.value?.carried_from_activity_id
      ) || null
    : null
);

const assignments = computed(() =>
  activity.value ? getActivityAssignments(activity.value.id) : []
);

const bucketTargets = computed(() =>
  activity.value ? getActivityTargets(activity.value.id) : []
);

const cumulativeActual = computed(() =>
  activity.value ? computeActivityCumulativeActual(activity.value.id) : 0
);

const progressPercent = computed(() =>
  activity.value ? computeActivityProgressPercent(activity.value) : null
);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Action Plans', to: '/pms/action-plans' },
  { label: activity.value ? activity.value.name : 'Activity' }
]);

// ─── Primary Pill Tabs ───────────────────────────────────────────────────────

type ActionPlanDetailTab = 'buckets' | 'assignments';
const detailTab = ref<ActionPlanDetailTab>('buckets');

const detailTabs = computed<TabItem[]>(() => [
  {
    id: 'buckets',
    label: 'Buckets',
    icon: CalendarRange,
    count: bucketTargets.value.length
  },
  {
    id: 'assignments',
    label: 'Roles',
    icon: Users,
    count: assignments.value.length
  }
]);

watch(activityId, () => {
  detailTab.value = 'buckets';
  bucketModal.open = false;
});

function stripHtml(raw: string | null): string {
  if (!raw) return '—';
  return raw.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() || '—';
}

function getUnitLabel(val: string | null): string {
  if (!val) return '—';
  return measureUnitOptions.find((o) => o.value === val)?.label || val;
}

function getPolarityLabel(val: string | null): string {
  if (!val) return '—';
  return measurePolarityOptions.find((o) => o.value === val)?.label || val;
}

function getScoringLabel(val: string | null): string {
  if (!val) return '—';
  return measureScoringOptions.find((o) => o.value === val)?.label || val;
}

// ─── Top-Right Lifecycle Progression (Zero Floating CRUD Buttons) ────────────

const isActiveRecord = computed(
  () => Boolean(activity.value && activity.value.state === 'active')
);

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function transitionActivityState(nextState: ActivityState, note?: string) {
  if (!activity.value) return;
  if (
    nextState === 'done' &&
    activity.value.requires_evidence &&
    bucketTargets.value.every((b) => b.actual_value === null)
  ) {
    toast.warning(
      'Record at least one verified bucket reading before marking an evidence-required activity as Done.'
    );
    return;
  }

  const prevLabel = getActivityStateLabel(activity.value.activity_state);
  const nextLabel = getActivityStateLabel(nextState);
  activity.value.activity_state = nextState;
  activity.value.logs.unshift({
    id: Date.now(),
    category: 'lifecycle',
    actor: resolveActivityOwnerLabel(activity.value),
    action: `moved activity from ${prevLabel} to ${nextLabel}${note ? ` (${note})` : ''}.`,
    changed_at: todayIso()
  });
  toast.success(`Activity moved to ${nextLabel}.`);
}

const moreMenuItems = computed<DropdownMenuItem[]>(() => {
  if (!activity.value) return [];
  const items: DropdownMenuItem[] = [];
  const s = activity.value.activity_state;

  if (isActiveRecord.value && s === 'in_progress') {
    items.push({
      key: 'mark-delayed',
      label: 'Mark Delayed',
      icon: AlertTriangle,
      onClick: () => transitionActivityState('delayed')
    });
  }
  if (isActiveRecord.value && ['planned', 'in_progress', 'delayed'].includes(s)) {
    items.push({
      key: 'carry-over',
      label: 'Carry Over',
      icon: ArrowRight,
      onClick: () => transitionActivityState('carried_over')
    });
    items.push({
      key: 'drop',
      label: 'Drop',
      icon: X,
      destructive: true,
      onClick: () => transitionActivityState('dropped')
    });
  }
  items.push({
    key: 'print',
    label: 'Print',
    icon: Printer,
    onClick: () => window.print()
  });
  return items;
});

// ─── Time-Bucket Progress & Locked-Bucket Correction Modal ───────────────────

const bucketModal = reactive<{
  open: boolean;
  isLockedCorrection: boolean;
  targetRow: ScorecardActivityTargetRecord | null;
  actual_value: string;
  problems: string;
  solutions: string;
  lock_bucket: boolean;
  correction_reason: string;
  errors: Record<string, string>;
}>({
  open: false,
  isLockedCorrection: false,
  targetRow: null,
  actual_value: '',
  problems: '',
  solutions: '',
  lock_bucket: false,
  correction_reason: '',
  errors: {}
});

function openBucketModal(row: ScorecardActivityTargetRecord) {
  bucketModal.targetRow = row;
  bucketModal.isLockedCorrection = Boolean(row.locked_at);
  bucketModal.actual_value = row.actual_value !== null ? String(row.actual_value) : '';
  bucketModal.problems = row.problems || '';
  bucketModal.solutions = row.solutions || '';
  bucketModal.lock_bucket = Boolean(row.locked_at);
  bucketModal.correction_reason = '';
  bucketModal.errors = {};
  bucketModal.open = true;
}

function saveBucketProgress() {
  if (!activity.value || !bucketModal.targetRow) return;
  bucketModal.errors = {};

  if (bucketModal.actual_value === '' || Number.isNaN(Number(bucketModal.actual_value))) {
    bucketModal.errors.actual_value = 'Enter a valid numeric actual reading.';
    return;
  }
  if (bucketModal.isLockedCorrection && !bucketModal.correction_reason.trim()) {
    bucketModal.errors.correction_reason =
      'A correction reason is required to modify a locked time-bucket reading.';
    return;
  }

  const row = bucketModal.targetRow;
  const newActual = Number(bucketModal.actual_value);
  const previousActual = row.actual_value;
  const stamp = todayIso();
  const actorId = activity.value.responsible_employee_id || 204;
  const actorName = getEmployeeRefById(actorId)?.name || resolveActivityOwnerLabel(activity.value);

  row.actual_value = newActual;
  row.achievement_percent =
    row.target_value && row.target_value > 0
      ? Number(((newActual / row.target_value) * 100).toFixed(2))
      : null;
  row.problems = bucketModal.problems.trim() || null;
  row.solutions = bucketModal.solutions.trim() || null;

  if (bucketModal.isLockedCorrection) {
    row.correction_reason = bucketModal.correction_reason.trim();
    row.corrected_by_employee_id = actorId;
    row.corrected_at = stamp;

    activity.value.logs.unshift({
      id: Date.now(),
      category: 'correction',
      actor: actorName,
      action: `corrected locked ${getBucketLabel(row.bucket)} bucket (${formatDisplayDate(
        row.bucket_start
      )}) from ${previousActual ?? '—'} to ${newActual} (${row.correction_reason}).`,
      changed_at: stamp
    });
    toast.success('Locked bucket reading corrected and logged.');
  } else {
    row.reported_at = stamp;
    row.reported_by_employee_id = actorId;
    if (bucketModal.lock_bucket) {
      row.locked_at = stamp;
      row.locked_by_employee_id = scorecard.value?.supervisor_employee_id || actorId;
    }
    if (activity.value.activity_state === 'planned') {
      activity.value.activity_state = 'in_progress';
    }

    activity.value.logs.unshift({
      id: Date.now(),
      category: 'bucket',
      actor: actorName,
      action: `reported ${getBucketLabel(row.bucket)} reading (${newActual}${
        row.target_value !== null ? ` / ${row.target_value}` : ''
      })${bucketModal.lock_bucket ? ' and locked bucket' : ''}.`,
      changed_at: stamp
    });
    toast.success('Time-bucket progress saved.');
  }

  bucketModal.open = false;
}

// ─── Canonical Transparent-Canvas Activity Log (Figma 10679:31692) ───────────

const activityFilter = ref<'all' | 'lifecycle' | 'bucket' | 'correction'>('all');

const activityFilterItems = computed<DropdownMenuItem[]>(() => [
  {
    key: 'all',
    label: 'All Activity',
    icon: activityFilter.value === 'all' ? Check : undefined,
    onClick: () => {
      activityFilter.value = 'all';
    }
  },
  {
    key: 'bucket',
    label: 'Bucket Readings',
    icon: activityFilter.value === 'bucket' ? Check : undefined,
    onClick: () => {
      activityFilter.value = 'bucket';
    }
  },
  {
    key: 'correction',
    label: 'Locked Corrections',
    icon: activityFilter.value === 'correction' ? Check : undefined,
    onClick: () => {
      activityFilter.value = 'correction';
    }
  },
  {
    key: 'lifecycle',
    label: 'Status Transitions',
    icon: activityFilter.value === 'lifecycle' ? Check : undefined,
    onClick: () => {
      activityFilter.value = 'lifecycle';
    }
  }
]);

const activityMoreItems = computed<DropdownMenuItem[]>(() => [
  {
    key: 'copy-log',
    label: 'Copy Activity Log',
    icon: Copy,
    onClick: () => {
      const summary = filteredActivityLogs.value
        .map((e) => `${e.actor} ${e.action} — ${formatDisplayDate(e.changed_at)}`)
        .join('\n');
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        navigator.clipboard.writeText(summary).catch(() => {});
      }
      toast.info('Activity log copied to clipboard.');
    }
  }
]);

const filteredActivityLogs = computed(() => {
  if (!activity.value) return [];
  if (activityFilter.value === 'all') return activity.value.logs;
  return activity.value.logs.filter((e) => e.category === activityFilter.value);
});
</script>

<template>
  <div v-if="activity && anchorDisplay" class="detail-page">
    <!-- Transparent Top Breadcrumb Bar with Sealed Single Status Badge -->
    <div class="detail-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <BaseBadge :color="getActivityStateColor(activity.activity_state)" size="sm">
            {{ getActivityStateLabel(activity.activity_state) }}
          </BaseBadge>
        </template>
      </AppBreadcrumb>

      <div class="top-actions">
        <BaseDropdownMenu :items="moreMenuItems" align="right" minWidth="196px">
          <template #trigger="{ toggle }">
            <AppButton
              variant="secondary-gray"
              size="md"
              :iconOnly="true"
              aria-label="More actions"
              @click="toggle"
            >
              <MoreVertical :size="16" />
            </AppButton>
          </template>
        </BaseDropdownMenu>

        <AppButton
          v-if="isActiveRecord && activity.activity_state === 'planned'"
          variant="primary"
          size="md"
          @click="transitionActivityState('in_progress')"
        >
          Start Execution
          <template #icon-right><ArrowRight :size="15" /></template>
        </AppButton>

        <AppButton
          v-else-if="
            isActiveRecord &&
            ['in_progress', 'delayed'].includes(activity.activity_state)
          "
          variant="primary"
          size="md"
          @click="transitionActivityState('done')"
        >
          <template #icon-left><CheckCircle2 :size="15" /></template>
          Mark Completed
        </AppButton>
      </div>
    </div>

    <!-- CARD 1: Activity Dossier & Progress Summary -->
    <section class="detail-card">
      <div class="hero-block">
        <div class="hero-title-row">
          <h1 class="hero-title">{{ activity.name }}</h1>
          <BaseBadge :color="getActivityGroupColor(activity.activity_group)" size="sm">
            {{ getActivityGroupLabel(activity.activity_group) }}
          </BaseBadge>
        </div>
        <div class="hero-meta-row">
          <span v-if="scorecard">
            Scorecard:
            <router-link :to="`/pms/scorecards/${scorecard.id}`" class="inline-entity-link">
              {{ scorecard.code }}
            </router-link>
          </span>
          <span>{{ anchorDisplay.code }} · {{ anchorDisplay.title }}</span>
          <span>Responsible: {{ resolveActivityOwnerLabel(activity) }}</span>
          <span>
            Schedule:
            {{
              activity.is_continuous
                ? 'Continuous (Full Period)'
                : activity.start_date && activity.due_date
                ? formatDisplayDateRange(activity.start_date, activity.due_date)
                : '—'
            }}
          </span>
        </div>
      </div>

      <!-- Nested Alert 1: Delayed Activity -->
      <BaseAlert
        v-if="activity.activity_state === 'delayed'"
        type="subtle"
        status="warning"
        title="Activity Delayed"
        description="Review bucket problems and solutions below and record corrective readings or carry-over plans."
      >
        <template #title-badge>
          <BaseBadge color="warning" size="sm">Delayed</BaseBadge>
        </template>
      </BaseAlert>

      <!-- Nested Alert 2: Carried-Over Lineage -->
      <BaseAlert
        v-if="carriedFromActivity"
        type="subtle"
        status="info"
        :title="`Carried From ${carriedFromActivity.name}`"
        :description="stripHtml(activity.carry_reason)"
      >
        <template #title-badge>
          <BaseBadge color="blue" size="sm">Carried Over</BaseBadge>
        </template>
      </BaseAlert>

      <div class="kv-grid-3">
        <div class="kv-item">
          <span class="kv-label">Target</span>
          <span class="kv-value kv-strong tabular-nums">
            {{ activity.target_value !== null ? activity.target_value.toLocaleString() : '—' }}
          </span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Actual</span>
          <span class="kv-value kv-strong tabular-nums">
            {{ cumulativeActual.toLocaleString() }}
          </span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Achievement</span>
          <span class="kv-value kv-strong tabular-nums">
            {{ progressPercent !== null ? `${progressPercent}%` : '—' }}
          </span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Weight</span>
          <span class="kv-value tabular-nums">
            {{ activity.weight_percent !== null ? `${activity.weight_percent}%` : 'Unweighted' }}
          </span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Evidence</span>
          <div class="bool-cell">
            <FormCheckbox :model-value="activity.requires_evidence" size="sm" disabled />
            <span>{{ activity.requires_evidence ? 'Yes' : 'No' }}</span>
          </div>
        </div>
        <div class="kv-item">
          <span class="kv-label">Verification</span>
          <span class="kv-value">{{ stripHtml(activity.means_of_verification) }}</span>
        </div>
      </div>
    </section>

    <!-- PRIMARY ROUNDED PILL TABS -->
    <BaseTabs
      v-model="detailTab"
      :tabs="detailTabs"
      type="rounded"
      :showCount="true"
    />

    <!-- TAB 1: BUCKETS (ScorecardActivityTarget) -->
    <section v-if="detailTab === 'buckets'" class="detail-card flush-table-card">
      <div class="table-card-header">
        <h2 class="section-title">Buckets</h2>
        <span class="table-count-note">
          Click an open bucket to record progress, or click a locked bucket to log a correction
        </span>
      </div>

      <table class="erp-table">
        <thead>
          <tr>
            <th class="th-lead">Bucket</th>
            <th>Target</th>
            <th>Actual</th>
            <th>Achievement</th>
            <th>Issues</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="bucketTargets.length === 0">
            <td colspan="6" class="empty-table-cell">
              No time-bucket targets have been scheduled for this activity yet.
            </td>
          </tr>
          <tr
            v-for="b in bucketTargets"
            :key="b.id"
            class="clickable-row"
            @click="openBucketModal(b)"
          >
            <td class="td-lead">
              <div class="cell-stack">
                <span class="cell-primary">{{ getBucketLabel(b.bucket) }}</span>
                <span class="cell-sub">
                  {{ formatDisplayDateRange(b.bucket_start, b.bucket_end) }}
                </span>
              </div>
            </td>
            <td class="cell-nowrap tabular-nums">
              {{ b.target_value !== null ? b.target_value.toLocaleString() : '—' }}
            </td>
            <td class="cell-nowrap tabular-nums">
              {{ b.actual_value !== null ? b.actual_value.toLocaleString() : 'Not reported' }}
            </td>
            <td class="cell-nowrap tabular-nums">
              {{ b.achievement_percent !== null ? `${b.achievement_percent}%` : '—' }}
            </td>
            <td>
              <div v-if="b.problems || b.solutions" class="cell-stack">
                <span v-if="b.problems" class="cell-sub">Problem: {{ b.problems }}</span>
                <span v-if="b.solutions" class="cell-sub">Solution: {{ b.solutions }}</span>
              </div>
              <span v-else class="cell-muted">—</span>
            </td>
            <td class="cell-nowrap">
              <BaseBadge v-if="b.corrected_at" color="indigo" size="sm">
                Corrected
              </BaseBadge>
              <BaseBadge v-else-if="b.locked_at" color="purple" size="sm">
                Locked
              </BaseBadge>
              <BaseBadge v-else-if="b.reported_at" color="success" size="sm">
                Reported
              </BaseBadge>
              <BaseBadge v-else color="blue" size="sm">
                Open
              </BaseBadge>
            </td>
          </tr>
        </tbody>
      </table>
    </section>

    <!-- TAB 2: ROLES (ScorecardActivityAssignment) -->
    <section v-else-if="detailTab === 'assignments'" class="detail-card flush-table-card">
      <div class="table-card-header">
        <h2 class="section-title">Roles</h2>
        <span class="table-count-note tabular-nums">{{ assignments.length }} assigned</span>
      </div>

      <table class="erp-table">
        <thead>
          <tr>
            <th class="th-lead">Party</th>
            <th>Type</th>
            <th>Role</th>
            <th>Note</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="assignments.length === 0">
            <td colspan="4" class="empty-table-cell">
              No RACI role assignments recorded for this activity.
            </td>
          </tr>
          <tr v-for="asgn in assignments" :key="asgn.id">
            <td class="td-lead">
              <div class="party-lead-cell">
                <BaseAvatar
                  v-if="resolveAssignmentPartyDisplay(asgn).partyType === 'Employee'"
                  :src="resolveAssignmentPartyDisplay(asgn).avatar"
                  :name="resolveAssignmentPartyDisplay(asgn).name"
                  size="xs"
                  shape="circle"
                />
                <span class="cell-primary">{{ resolveAssignmentPartyDisplay(asgn).name }}</span>
              </div>
            </td>
            <td class="cell-nowrap">{{ resolveAssignmentPartyDisplay(asgn).partyType }}</td>
            <td class="cell-nowrap">
              <BaseBadge :color="getActivityRoleColor(asgn.role)" size="sm">
                {{ getActivityRoleLabel(asgn.role) }}
              </BaseBadge>
            </td>
            <td>{{ asgn.note || '—' }}</td>
          </tr>
        </tbody>
      </table>
    </section>

    <!-- COLLAPSED SCORING -->
    <BaseCollapsible
      title="Scoring"
      :default-open="false"
      radius="md"
    >
      <div class="kv-grid-3">
        <div class="kv-item">
          <span class="kv-label">Unit</span>
          <span class="kv-value">{{ getUnitLabel(activity.unit) }}</span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Polarity</span>
          <span class="kv-value">{{ getPolarityLabel(activity.polarity) }}</span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Method</span>
          <span class="kv-value">{{ getScoringLabel(activity.scoring_method) }}</span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Measure</span>
          <span class="kv-value">{{ getMeasureRefName(activity.scorecard_measure_id) }}</span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Parent</span>
          <span class="kv-value">
            <router-link
              v-if="parentActivity"
              :to="`/pms/action-plans/${parentActivity.id}`"
              class="inline-entity-link"
            >
              {{ parentActivity.name }}
            </router-link>
            <template v-else>Top-Level</template>
          </span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Note</span>
          <span class="kv-value">{{ stripHtml(activity.remark) }}</span>
        </div>
      </div>
    </BaseCollapsible>

    <!-- CANONICAL TRANSPARENT-CANVAS ACTIVITY LOG (Figma 10679:31692) -->
    <section class="activity-section">
      <div class="activity-header">
        <h2 class="activity-title">Activity Log</h2>
        <div class="activity-actions">
          <BaseDropdownMenu :items="activityFilterItems" align="right" minWidth="196px">
            <template #trigger="{ toggle }">
              <AppButton
                variant="secondary-gray"
                size="md"
                :iconOnly="true"
                aria-label="Filter activity log"
                @click="toggle"
              >
                <Filter :size="16" />
              </AppButton>
            </template>
          </BaseDropdownMenu>
          <BaseDropdownMenu :items="activityMoreItems" align="right" minWidth="196px">
            <template #trigger="{ toggle }">
              <AppButton
                variant="secondary-gray"
                size="md"
                :iconOnly="true"
                aria-label="Activity log options"
                @click="toggle"
              >
                <MoreVertical :size="16" />
              </AppButton>
            </template>
          </BaseDropdownMenu>
        </div>
      </div>

      <div v-if="filteredActivityLogs.length === 0" class="activity-empty">
        No activity entries match the selected filter.
      </div>
      <div v-else class="activity-timeline">
        <div
          v-for="(entry, idx) in filteredActivityLogs"
          :key="entry.id"
          class="activity-row"
        >
          <div class="activity-track">
            <span
              class="activity-dot"
              :class="{ 'activity-dot--current': idx === 0 }"
            ></span>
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

    <!-- TOP-ANCHORED BUCKET PROGRESS / LOCKED BUCKET CORRECTION MODAL -->
    <QuickCreateModal
      v-if="bucketModal.targetRow"
      v-model:show="bucketModal.open"
      :title="
        bucketModal.isLockedCorrection
          ? 'Correct Reading'
          : 'Record Progress'
      "
      save-label="Save"
      :show-expand-button="false"
      width="md"
      @save="saveBucketProgress"
      @cancel="bucketModal.open = false"
    >
      <div class="modal-form-stack">
        <BaseAlert
          v-if="bucketModal.isLockedCorrection"
          type="subtle"
          status="warning"
          title="Locked Bucket Correction"
          :description="`Locked on ${formatDisplayDate(
            bucketModal.targetRow.locked_at || ''
          )}. Any change preserves the audit trail and requires a documented correction reason.`"
        >
          <template #title-badge>
            <BaseBadge color="warning" size="sm">Audit Tracked</BaseBadge>
          </template>
        </BaseAlert>

        <div class="modal-grid-2">
          <FormInput
            :model-value="`${getBucketLabel(bucketModal.targetRow.bucket)} (${formatDisplayDateRange(
              bucketModal.targetRow.bucket_start,
              bucketModal.targetRow.bucket_end
            )})`"
            label="Bucket"
            disabled
          />
          <FormInput
            :model-value="
              bucketModal.targetRow.target_value !== null
                ? String(bucketModal.targetRow.target_value)
                : '—'
            "
            label="Target"
            disabled
          />
        </div>

        <FormInput
          v-model="bucketModal.actual_value"
          type="number"
          label="Actual"
          :error="bucketModal.errors.actual_value"
          required
        />

        <FormTextarea
          v-model="bucketModal.problems"
          label="Problems"
          :rows="2"
        />

        <FormTextarea
          v-model="bucketModal.solutions"
          label="Solutions"
          :rows="2"
        />

        <FormTextarea
          v-if="bucketModal.isLockedCorrection"
          v-model="bucketModal.correction_reason"
          label="Reason"
          :rows="2"
          :error="bucketModal.errors.correction_reason"
          required
        />

        <FormCheckbox
          v-else
          v-model="bucketModal.lock_bucket"
          label="Lock Bucket"
          description="Closes this bucket against routine edits so future changes require a formal correction reason."
        />
      </div>
    </QuickCreateModal>
  </div>

  <div v-else class="detail-page">
    <AppBreadcrumb
      :items="[{ label: 'Action Plans', to: '/pms/action-plans' }, { label: 'Not Found' }]"
      :noMargin="true"
    />
    <section class="detail-card">
      <BaseAlert
        type="subtle"
        status="error"
        title="Activity Not Found"
        description="The requested action plan activity does not exist or was removed."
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
  background: transparent;
}

.top-actions {
  display: flex;
  align-items: center;
  gap: 8px;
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

.kv-strong {
  font-weight: 600;
}

.bool-cell {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.erp-table {
  width: 100%;
  border-collapse: collapse;
}

.erp-table th {
  height: 36px;
  background: var(--alias-color-background-primary, #fafafa);
  color: var(--alias-color-text-secondary, #404040);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  line-height: 18px;
  text-align: left;
  padding: 8px 16px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  white-space: nowrap;
}

.erp-table th.th-lead {
  padding-left: 24px;
}

.erp-table td {
  padding: 12px 16px;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  color: var(--alias-color-text-secondary, #404040);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  vertical-align: middle;
  text-align: left;
}

.erp-table td.td-lead {
  padding-left: 24px;
}

.erp-table tbody tr:last-child td {
  border-bottom: none;
}

.clickable-row {
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.clickable-row:hover {
  background: var(--alias-color-background-primary, #fafafa);
}

.cell-nowrap {
  white-space: nowrap;
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

.cell-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.cell-primary {
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.party-lead-cell {
  display: flex;
  align-items: center;
  gap: 8px;
}

.cell-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  line-height: 18px;
  color: var(--alias-color-text-tertiary, #737373);
}

.cell-muted {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
}

.empty-table-cell {
  padding: 32px 24px !important;
  text-align: center !important;
  color: var(--alias-color-text-tertiary, #737373);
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

@media (max-width: 900px) {
  .kv-grid-3,
  .modal-grid-2 {
    grid-template-columns: 1fr;
  }
}
</style>
