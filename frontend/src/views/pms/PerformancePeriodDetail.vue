<script setup lang="ts">
import FormToggle from '../../components/common/forms/FormToggle.vue';
import { computed, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  MoreVertical, Edit2, ArrowRight, CheckCircle2, Printer, Filter, Copy, Check
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import { useToast } from '../../composables/useToast';
import ProgressBar from '../../components/common/ui/ProgressBar.vue';
import { formatDisplayDate, formatDisplayDateRange } from '../../utils/dateFormat';
import {
  performancePeriodsStore,
  getPeriodTimePassed,
  PERIOD_STATE_TRANSITIONS,
  getEntityById,
  getPeriodFramework,
  getPeriodStrategicPlan,
  getPeriodTypeLabel,
  getPeriodTypeBadgeColor,
  getPeriodStateLabel,
  getPeriodStateBadgeColor,
  getTransitionActionLabel,
  isEvaluationWindow,
  transitionPerformancePeriodState,
  type PerformancePeriodState
} from './performancePeriodData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const periodId = computed(() => Number(route.params.id));
const period = computed(
  () => performancePeriodsStore.value.find((p) => p.id === periodId.value) || null
);

watch(periodId, () => {
  transitionModal.open = false;
});

const framework = computed(() =>
  period.value ? getPeriodFramework(period.value.performance_framework_id) : null
);

const parentPeriod = computed(() =>
  period.value?.parent_id
    ? performancePeriodsStore.value.find((p) => p.id === period.value?.parent_id) || null
    : null
);

const strategicPlan = computed(() =>
  period.value?.strategic_plan_id
    ? getPeriodStrategicPlan(period.value.strategic_plan_id)
    : null
);

const childPeriods = computed(() =>
  period.value
    ? performancePeriodsStore.value.filter((p) => p.parent_id === period.value?.id)
    : []
);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Performance Periods', to: '/pms/periods' },
  { label: period.value ? period.value.code : 'Performance Period' }
]);

const isActiveRecord = computed(() => Boolean(period.value && period.value.state === 'active'));

// Primary next-step lifecycle CTA on top-right of transparent breadcrumb bar
const primaryNextState = computed<PerformancePeriodState | null>(() => {
  if (!isActiveRecord.value || !period.value) return null;
  const allowed = PERIOD_STATE_TRANSITIONS[period.value.period_state] || [];
  if (allowed.length === 0) return null;
  if (period.value.period_state === 'planning' && framework.value) {
    return framework.value.agreement_due_days === null ? 'in_progress' : 'agreement';
  }
  return allowed[0];
});

// Secondary operational lifecycle & print actions only (ZERO floating CRUD Edit/Delete buttons)
const moreMenuItems = computed<DropdownMenuItem[]>(() => {
  if (!period.value) return [];
  const items: DropdownMenuItem[] = [];
  if (isActiveRecord.value && period.value.period_state !== 'closed') {
    items.push({
      key: 'edit',
      label: 'Edit',
      icon: Edit2,
      onClick: () => router.push(`/pms/periods/${period.value?.id}/edit`)
    });
  }
  if (isActiveRecord.value && period.value.period_state === 'evaluation') {
    items.push({
      key: 'close-direct',
      label: 'Close Period',
      icon: CheckCircle2,
      onClick: () => openTransitionModal('closed')
    });
  }
  if (
    isActiveRecord.value &&
    period.value.period_state === 'planning' &&
    framework.value?.agreement_due_days !== null
  ) {
    items.push({
      key: 'skip-agreement',
      label: 'Start Execution',
      icon: ArrowRight,
      onClick: () => openTransitionModal('in_progress')
    });
  }
  items.push({
    key: 'print',
    label: 'Print Period',
    icon: Printer,
    onClick: () => window.print()
  });
  return items;
});

// ─── Lifecycle Transition Modal ──────────────────────────────────────────────
const transitionModal = reactive<{
  open: boolean;
  toState: PerformancePeriodState;
  note: string;
  error: string;
}>({
  open: false,
  toState: 'planning',
  note: '',
  error: ''
});

const willLockFramework = computed(() => {
  if (!period.value || !framework.value) return false;
  return period.value.period_state === 'draft' && !framework.value.locked_at;
});

function openTransitionModal(toState: PerformancePeriodState) {
  transitionModal.toState = toState;
  transitionModal.note = '';
  transitionModal.error = '';
  transitionModal.open = true;
}

function submitTransition() {
  if (!period.value) return;
  const res = transitionPerformancePeriodState({
    periodId: period.value.id,
    toState: transitionModal.toState,
    note: transitionModal.note
  });
  if (!res.ok) {
    transitionModal.error = res.message;
    return;
  }
  toast.success(res.message);
  transitionModal.open = false;
}

// ─── Canonical Transparent-Canvas Activity Log (Figma 10679:31692) ───────────
const activityFilter = ref<'all' | 'planning' | 'execution' | 'evaluation'>('all');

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
    key: 'planning',
    label: 'Planning & Agreement',
    icon: activityFilter.value === 'planning' ? Check : undefined,
    onClick: () => {
      activityFilter.value = 'planning';
    }
  },
  {
    key: 'execution',
    label: 'Execution Events',
    icon: activityFilter.value === 'execution' ? Check : undefined,
    onClick: () => {
      activityFilter.value = 'execution';
    }
  },
  {
    key: 'evaluation',
    label: 'Evaluation & Closure',
    icon: activityFilter.value === 'evaluation' ? Check : undefined,
    onClick: () => {
      activityFilter.value = 'evaluation';
    }
  }
]);

const activityMoreItems = computed<DropdownMenuItem[]>(() => [
  {
    key: 'copy-log',
    label: 'Copy Activity Log',
    icon: Copy,
    onClick: () => {
      const summary = filteredActivityEntries.value
        .map((e) => `${e.text} — ${formatDisplayDate(e.date)}`)
        .join('\n');
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        navigator.clipboard.writeText(summary).catch(() => {});
      }
      toast.info('Activity log copied to clipboard.');
    }
  }
]);

interface ActivityTimelineEntry {
  id: string;
  category: 'planning' | 'execution' | 'evaluation';
  text: string;
  date: string;
}

const activityEntries = computed<ActivityTimelineEntry[]>(() => {
  if (!period.value) return [];
  return period.value.logs.map((entry) => {
    const category: 'planning' | 'execution' | 'evaluation' =
      entry.to_state === 'in_progress'
        ? 'execution'
        : ['evaluation', 'calibration', 'closed'].includes(entry.to_state)
        ? 'evaluation'
        : 'planning';
    const fromText = entry.from_state ? getPeriodStateLabel(entry.from_state) : 'Created';
    const toText = getPeriodStateLabel(entry.to_state);
    return {
      id: `log-${entry.id}`,
      category,
      text: `${entry.actor} moved period from ${fromText} to ${toText} (${entry.note}).`,
      date: entry.changed_at
    };
  });
});

const filteredActivityEntries = computed(() => {
  if (activityFilter.value === 'all') return activityEntries.value;
  return activityEntries.value.filter((e) => e.category === activityFilter.value);
});
</script>

<template>
  <div v-if="period && framework" class="detail-page">
    <!-- Transparent Top Breadcrumb Bar with Sealed Single Status Badge -->
    <div class="detail-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <BaseBadge :color="getPeriodStateBadgeColor(period.period_state)" size="sm">
            {{ getPeriodStateLabel(period.period_state) }}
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
          v-if="primaryNextState"
          variant="primary"
          size="md"
          @click="openTransitionModal(primaryNextState)"
        >
          {{ getTransitionActionLabel(primaryNextState) }}
          <template #icon-right><ArrowRight :size="15" /></template>
        </AppButton>
      </div>
    </div>

    <!-- CARD 1: Period Dossier & Schedule Gates -->
    <section class="detail-card">
      <div class="hero-block">
        <div class="hero-title-row">
          <h1 class="hero-title">{{ period.name }}</h1>
          <BaseBadge :color="getPeriodTypeBadgeColor(period.period_type)" size="sm">
            {{ getPeriodTypeLabel(period.period_type) }}
          </BaseBadge>
        </div>
        <div class="hero-meta-row">
          <span class="tabular-nums">{{ period.code }}</span>
          <span>{{ getEntityById(period.entity_id)?.name || '—' }}</span>
          <span class="tabular-nums">{{ framework.code }} v{{ framework.version }}</span>
          <span v-if="parentPeriod">
            Parent:
            <router-link :to="`/pms/periods/${parentPeriod.id}`" class="inline-entity-link">
              {{ parentPeriod.code }}
            </router-link>
          </span>
        </div>
      </div>

      <BaseAlert
        v-if="period.period_state === 'closed'"
        type="subtle"
        status="success"
        title="Closed Period"
        :description="`This window is closed and all evaluation scores and achievement bands are frozen as immutable snapshots${
          period.results_announced_at
            ? ` (announced ${formatDisplayDate(period.results_announced_at)})`
            : ''
        }.`"
      >
        <template #title-badge>
          <BaseBadge color="success" size="sm">Finalized</BaseBadge>
        </template>
      </BaseAlert>

      <BaseAlert
        v-else-if="willLockFramework"
        type="subtle"
        status="warning"
        :title="`Opening Planning Locks ${framework.code} v${framework.version}`"
        description="This framework version has not yet been locked. Moving this period out of Draft will lock the version and its schemes."
      >
        <template #title-badge>
          <BaseBadge color="warning" size="sm">Rulebook Lock</BaseBadge>
        </template>
      </BaseAlert>

      <div class="kv-grid-3">
        <div class="kv-item">
          <span class="kv-label">Window</span>
          <span class="kv-value kv-strong">
            {{ formatDisplayDateRange(period.period_start, period.period_end) }}
          </span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Time Passed</span>
          <ProgressBar
            :value="getPeriodTimePassed(period).percent"
            :caption="getPeriodTimePassed(period).caption"
            :ariaLabel="`Time passed in ${period.name}`"
          />
        </div>
        <div class="kv-item">
          <span class="kv-label">Evaluation Window</span>
          <span class="kv-value">
            <FormToggle :model-value="Boolean(isEvaluationWindow(period))" size="sm" disabled :label="isEvaluationWindow(period) ? 'Yes' : 'No'" />
          </span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Plan</span>
          <span class="kv-value">
            {{ strategicPlan ? `${strategicPlan.name} (${strategicPlan.code})` : '—' }}
          </span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Planning Due</span>
          <span class="kv-value">
            {{ period.planning_due_date ? formatDisplayDate(period.planning_due_date) : '—' }}
          </span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Plan Lock</span>
          <span class="kv-value">
            {{ period.plan_lock_date ? formatDisplayDate(period.plan_lock_date) : '—' }}
          </span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Agreement Due</span>
          <span class="kv-value">
            {{ period.agreement_due_date ? formatDisplayDate(period.agreement_due_date) : '—' }}
          </span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Evaluation Start</span>
          <span class="kv-value">
            {{ period.evaluation_start_date ? formatDisplayDate(period.evaluation_start_date) : '—' }}
          </span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Evaluation Due</span>
          <span class="kv-value">
            {{ period.evaluation_due_date ? formatDisplayDate(period.evaluation_due_date) : '—' }}
          </span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Announced</span>
          <span class="kv-value">
            {{ period.results_announced_at ? formatDisplayDate(period.results_announced_at) : '—' }}
          </span>
        </div>
      </div>
    </section>

    <!-- CARD 2: Edge-to-Edge Sub-Periods Table (Borderless Header) -->
    <section class="detail-card flush-table-card">
      <div class="table-card-header">
        <h2 class="section-title">Sub-Periods</h2>
        <span class="table-count-note tabular-nums">
          {{ childPeriods.length }} {{ childPeriods.length === 1 ? 'sub-period' : 'sub-periods' }}
        </span>
      </div>

      <div class="table-scroll-x">
        <table class="erp-table">
          <thead>
            <tr>
              <th class="th-lead">Sub-Period</th>
              <th>Type</th>
              <th>Window</th>
              <th>Evaluation Due</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="childPeriods.length === 0">
              <td colspan="5" class="empty-table-cell">
                No child half-year or quarterly sub-periods are linked under this period.
              </td>
            </tr>
            <tr
              v-for="child in childPeriods"
              :key="child.id"
              class="clickable-row"
              @click="router.push(`/pms/periods/${child.id}`)"
            >
              <td class="td-lead">
                <div class="cell-stack">
                  <span class="cell-primary">{{ child.name }}</span>
                  <span class="cell-sub tabular-nums">{{ child.code }}</span>
                </div>
              </td>
              <td class="cell-nowrap">
                <span class="cell-muted">{{ getPeriodTypeLabel(child.period_type) }}</span>
              </td>
              <td class="cell-nowrap">
                <span class="cell-muted">
                  {{ formatDisplayDateRange(child.period_start, child.period_end) }}
                </span>
              </td>
              <td class="cell-nowrap">
                <span class="cell-muted">
                  {{ child.evaluation_due_date ? formatDisplayDate(child.evaluation_due_date) : '—' }}
                </span>
              </td>
              <td class="cell-nowrap">
                <BaseBadge :color="getPeriodStateBadgeColor(child.period_state)" size="sm">
                  {{ getPeriodStateLabel(child.period_state) }}
                </BaseBadge>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- CARD 3: Collapsed-by-Default Framework Rules -->
    <BaseCollapsible title="Framework Rules" :default-open="false" radius="md">
      <template #header-right>
        <BaseBadge :color="framework.locked_at ? 'indigo' : 'blue'" size="sm">
          {{ framework.locked_at ? 'Version Locked' : 'Draft Version' }}
        </BaseBadge>
      </template>

      <div class="kv-grid-3">
        <div class="kv-item">
          <span class="kv-label">Rulebook</span>
          <span class="kv-value">{{ framework.name }} ({{ framework.code }} v{{ framework.version }})</span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Evaluation Rhythm</span>
          <span class="kv-value">{{ getPeriodTypeLabel(framework.evaluation_period_type) }}</span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Tracking Depth</span>
          <span class="kv-value">{{ framework.tracking_depth }}</span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Weight Mode</span>
          <span class="kv-value">{{ framework.weight_mode }}</span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Agreement Offset</span>
          <span class="kv-value tabular-nums">
            {{ framework.agreement_due_days !== null ? `${framework.agreement_due_days} days` : 'Not required' }}
          </span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Locked On</span>
          <span class="kv-value">
            {{ framework.locked_at ? formatDisplayDate(framework.locked_at) : 'Unlocked' }}
          </span>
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

      <div v-if="filteredActivityEntries.length === 0" class="activity-empty">
        No activity entries match the selected filter.
      </div>
      <div v-else class="activity-timeline">
        <div
          v-for="(entry, idx) in filteredActivityEntries"
          :key="entry.id"
          class="activity-row"
        >
          <div class="activity-track">
            <span
              class="activity-dot"
              :class="{ 'activity-dot--current': idx === 0 }"
            ></span>
            <span
              v-if="idx < filteredActivityEntries.length - 1"
              class="activity-connector"
            ></span>
          </div>
          <p class="activity-text">
            {{ entry.text }} — {{ formatDisplayDate(entry.date) }}
          </p>
        </div>
      </div>
    </section>

    <!-- Top-Anchored Lifecycle Transition Modal -->
    <QuickCreateModal
      v-model:show="transitionModal.open"
      :title="getTransitionActionLabel(transitionModal.toState)"
      save-label="Submit"
      :show-expand-button="false"
      width="md"
      @save="submitTransition"
      @cancel="transitionModal.open = false"
    >
      <div class="modal-form-stack">
        <BaseAlert
          v-if="willLockFramework"
          type="subtle"
          status="warning"
          title="Locks Framework Version"
          :description="`Leaving Draft will permanently lock ${framework.code} v${framework.version} so historical periods preserve their rulebook.`"
        >
          <template #title-badge>
            <BaseBadge color="warning" size="sm">Rulebook Lock</BaseBadge>
          </template>
        </BaseAlert>

        <BaseAlert
          v-if="transitionModal.error"
          type="subtle"
          status="error"
          title="Cannot Advance Period"
          :description="transitionModal.error"
        />

        <div class="modal-grid-2">
          <FormInput :model-value="period.name" label="Period" disabled />
          <FormInput
            :model-value="`${getPeriodStateLabel(period.period_state)} → ${getPeriodStateLabel(transitionModal.toState)}`"
            label="Transition"
            disabled
          />
        </div>

        <FormTextarea
          v-model="transitionModal.note"
          label="Note"
          :rows="3"
        />
      </div>
    </QuickCreateModal>
  </div>

  <div v-else class="detail-page">
    <AppBreadcrumb
      :items="[{ label: 'Performance Periods', to: '/pms/periods' }, { label: 'Not Found' }]"
      :noMargin="true"
    />
    <section class="detail-card">
      <BaseAlert
        type="subtle"
        status="error"
        title="Period Not Found"
        description="The requested performance period does not exist or was removed."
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
