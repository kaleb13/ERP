<!-- The Action Plan tab of a scorecard: every objective with the things to do to reach it. -->
<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { ChevronDown, ChevronRight, ExternalLink, MoreVertical, Plus } from 'lucide-vue-next';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseDropdownMenu from '../../components/common/overlays/BaseDropdownMenu.vue';
import FormToggle from '../../components/common/forms/FormToggle.vue';
import ProgressBar from '../../components/common/ui/ProgressBar.vue';
import ActivityPopups from './ActivityPopups.vue';
import ActivityWeightsModal from './ActivityWeightsModal.vue';
import type { ScorecardRecord } from './scorecardData';
import { dueText, resultText } from './useActivityActions';
import {
  activitiesWithoutWeight,
  countDone,
  dueTarget,
  getActivityStateColor,
  getActivityStateLabel,
  isLateActivity,
  isOpenActivity,
  possibleActivityStates,
  plannableScorecards,
  planGroups,
  planLines,
  planSummary,
  resolveActivityOwnerLabel,
  scorecardActivitiesStore,
  type PlanGroup
} from './actionPlanData';

const props = defineProps<{ scorecard: ScorecardRecord }>();

const popups = ref<InstanceType<typeof ActivityPopups> | null>(null);

const canPlan = computed(() => plannableScorecards().some((s) => s.id === props.scorecard.id));
const hasInactive = computed(() =>
  scorecardActivitiesStore.value.some((a) => a.scorecard_id === props.scorecard.id && a.state === 'inactive')
);
const showInactive = ref(false);
const closed = ref<Set<number>>(new Set());
watch(
  () => props.scorecard.id,
  () => {
    showInactive.value = false;
    closed.value = new Set();
  }
);

const weightsModal = ref<InstanceType<typeof ActivityWeightsModal> | null>(null);
const unweighted = computed(() => (canPlan.value ? activitiesWithoutWeight(props.scorecard.id).length : 0));

const summary = computed(() => planSummary(props.scorecard.id));
const groups = computed(() =>
  planGroups(props.scorecard.id, showInactive.value).map((group) => ({
    ...group,
    lines: planLines(group.activities, closed.value),
    done: countDone(group.activities)
  }))
);

const groupLabels = { objective: 'Objective', initiative: 'Initiative', learning_growth: 'Learning' };

const toggleSteps = (id: number) => {
  const next = new Set(closed.value);
  if (!next.delete(id)) next.add(id);
  closed.value = next;
};

/** From a section, the new activity starts with that section chosen. */
const createActivity = (group?: PlanGroup) =>
  popups.value?.create({
    scorecardId: props.scorecard.id,
    group: group?.kind,
    objectiveId: group?.kind === 'objective' ? Number(group.id) : undefined,
    initiativeId: group?.kind === 'initiative' ? Number(group.id) : undefined
  });
</script>

<template>
  <div class="plan-stack">
    <section class="detail-card">
      <div class="kv-grid">
        <div class="kv-item">
          <span class="kv-label">Progress</span>
          <ProgressBar
            v-if="summary.total"
            :value="summary.percent"
            :caption="`${summary.done} of ${summary.total} done`"
            ariaLabel="Activities done"
          />
          <span v-else class="kv-value">Nothing planned yet</span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Reports Due</span>
          <span class="kv-value tabular-nums">{{ summary.reportsDue }}</span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Late</span>
          <span class="kv-value tabular-nums" :class="{ 'is-late': summary.late > 0 }">{{ summary.late }}</span>
        </div>
        <div class="summary-actions">
          <FormToggle v-if="hasInactive" v-model="showInactive" size="sm" label="Show Inactive" />
          <AppButton v-if="canPlan" variant="primary" size="md" @click="createActivity()">
            <template #icon-left><Plus :size="15" /></template>
            Create Activity
          </AppButton>
        </div>
      </div>

      <BaseAlert
        v-if="unweighted"
        class="weight-alert"
        type="subtle"
        status="warning"
        :title="unweighted === 1 ? '1 Activity Has No Weight' : `${unweighted} Activities Have No Weight`"
        description="The evaluation needs a weight to score an activity."
      >
        <template #button>
          <AppButton variant="secondary-gray" size="sm" @click="weightsModal?.open(scorecard.id)">
            Add Weights
            <template #icon-right><ExternalLink :size="14" /></template>
          </AppButton>
        </template>
      </BaseAlert>
    </section>

    <section v-if="groups.length === 0" class="detail-card">
      <p class="group-empty">This scorecard has no objectives yet. Add them first.</p>
    </section>

    <section v-for="group in groups" :key="group.key" class="detail-card plan-group">
      <div class="group-header">
        <div class="group-heading">
          <span v-if="group.kind !== 'learning_growth'" class="kv-label">
            {{ groupLabels[group.kind] }}<template v-if="group.partOf"> · part of {{ group.partOf }}</template>
          </span>
          <h2 class="section-title">{{ group.name }}</h2>
        </div>
        <div class="group-side">
          <span v-if="group.done.total" class="group-count tabular-nums">
            {{ group.done.done }} of {{ group.done.total }} done
          </span>
          <span v-else-if="group.lines.length === 0" class="group-count is-empty">Nothing planned yet</span>
          <AppButton v-if="canPlan" variant="secondary-gray" size="sm" @click="createActivity(group)">
            <template #icon-left><Plus :size="14" /></template>
            Create Activity
          </AppButton>
        </div>
      </div>

      <div v-if="group.lines.length" class="table-scroll">
        <table class="erp-table">
          <colgroup>
            <col />
            <col class="col-owner" />
            <col class="col-due" />
            <col class="col-status" />
            <col class="col-progress" />
            <col class="col-actions" />
          </colgroup>
          <thead>
            <tr>
              <th class="th-lead">Activity</th>
              <th>Owner</th>
              <th>Due Date</th>
              <th>Status</th>
              <th>Result</th>
              <th class="th-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="{ activity, depth, childCount, stepOf } in group.lines"
              :key="activity.id"
              class="clickable-row"
              tabindex="0"
              @click="popups?.open(activity)"
              @keydown.enter.self="popups?.open(activity)"
            >
              <td class="td-lead td-tree" :style="{ '--depth': depth }">
                <div class="tree-lead">
                  <button
                    v-if="childCount"
                    type="button"
                    class="tree-toggle"
                    :aria-expanded="!closed.has(activity.id)"
                    :aria-label="`${closed.has(activity.id) ? 'Show' : 'Hide'} steps of ${activity.name}`"
                    @click.stop="toggleSteps(activity.id)"
                  >
                    <ChevronRight v-if="closed.has(activity.id)" :size="14" />
                    <ChevronDown v-else :size="14" />
                  </button>
                  <span v-else class="tree-toggle-space" aria-hidden="true"></span>
                  <div class="cell-stack">
                    <span class="cell-primary">{{ activity.name }}</span>
                    <span v-if="stepOf" class="cell-sub">Step of {{ stepOf }}</span>
                  </div>
                </div>
              </td>
              <td>{{ resolveActivityOwnerLabel(activity) }}</td>
              <td class="tabular-nums" :class="{ 'is-late': isLateActivity(activity) }">{{ dueText(activity) }}</td>
              <td>
                <BaseBadge v-if="activity.state === 'inactive'" color="gray" size="sm">Inactive</BaseBadge>
                <BaseBadge
                  v-else
                  :clickable="possibleActivityStates(activity).length > 0"
                  :color="getActivityStateColor(activity.activity_state)"
                  size="sm"
                  :title="possibleActivityStates(activity).length ? 'Click to change status' : undefined"
                  @click.stop="popups?.changeStatus(activity)"
                >
                  {{ getActivityStateLabel(activity.activity_state) }}
                </BaseBadge>
              </td>
              <td>
                <span class="tertiary-plain-text tabular-nums">{{ resultText(activity) }}</span>
              </td>
              <td class="td-actions" @click.stop>
                <div class="row-actions">
                  <AppButton v-if="dueTarget(activity)" variant="secondary-gray" size="sm" @click="popups?.report(activity)">
                    Report
                  </AppButton>
                <BaseDropdownMenu :items="popups?.rowMenu(activity) ?? []" align="right" minWidth="176px">
                  <template #trigger="{ toggle }">
                    <button
                      type="button"
                      class="btn-action-dots"
                      :aria-label="`Actions for ${activity.name}`"
                      @click.stop="toggle"
                    >
                      <MoreVertical :size="18" />
                    </button>
                  </template>
                </BaseDropdownMenu>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <ActivityWeightsModal ref="weightsModal" />
    <ActivityPopups ref="popups" />
  </div>
</template>

<style scoped>
.weight-alert {
  margin-top: 16px;
}

.erp-table th.th-actions,
.erp-table td.td-actions {
  width: 150px;
}

.row-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

.plan-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
  font-family: var(--qmt-font-family-sans);
}

.group-header,
.group-side {
  display: flex;
  align-items: center;
}

.group-header {
  justify-content: space-between;
  gap: 16px;
}

.summary-actions {
  display: flex;
  align-items: center;
  gap: 16px;
}

.group-side {
  flex-shrink: 0;
  gap: 16px;
}

.detail-card {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 24px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
}

.detail-card.plan-group {
  gap: 0;
  padding: 0;
  overflow: hidden;
}

.group-header {
  padding: 16px 24px;
}

.group-heading,
.kv-item,
.cell-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.kv-item {
  gap: 4px;
}

.section-title,
.group-empty {
  margin: 0;
  color: var(--alias-color-text-secondary, #404040);
}

.section-title {
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  line-height: 20px;
}

.group-empty {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.kv-grid {
  display: grid;
  grid-template-columns: minmax(0, 2fr) repeat(2, minmax(0, 1fr)) auto;
  gap: 20px;
}

.kv-label,
.cell-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  line-height: 16px;
  color: var(--alias-color-text-tertiary, #737373);
}

.kv-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  line-height: 20px;
  color: var(--alias-color-text-secondary, #404040);
}

.group-count {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.group-count.is-empty {
  color: var(--alias-color-text-warning, #bb4d00);
}

.kv-value.is-late,
.erp-table td.is-late {
  color: var(--alias-color-text-error, #c10007);
}

.table-scroll {
  overflow-x: auto;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

/* Fixed widths keep the columns in line from one objective to the next */
.erp-table {
  width: 100%;
  min-width: 1080px;
  table-layout: fixed;
  border-collapse: collapse;
}

.col-owner {
  width: 168px;
}

.col-due {
  width: 128px;
}

.col-status {
  width: 120px;
}

.col-progress {
  width: 200px;
}

.col-actions {
  width: 150px;
}

.erp-table th {
  height: 36px;
  padding: 8px 12px;
  background: var(--alias-color-background-primary, #fafafa);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  line-height: 18px;
  color: var(--alias-color-text-secondary, #404040);
  text-align: left;
  white-space: nowrap;
}

.erp-table td {
  padding: 10px 12px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  color: var(--alias-color-text-secondary, #404040);
  text-align: left;
  vertical-align: middle;
}

.erp-table tbody tr:last-child td {
  border-bottom: none;
}

.erp-table th.th-lead {
  padding-left: 24px;
}

.erp-table td.td-tree {
  padding-left: calc(24px + var(--depth) * 22px);
}

.erp-table th.th-actions,
.erp-table td.td-actions {
  padding-right: 24px;
  text-align: center;
}

.clickable-row {
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.clickable-row:hover {
  background: var(--alias-color-background-primary, #fafafa);
}

.tree-lead {
  display: flex;
  align-items: center;
  gap: 8px;
}

.tree-toggle-space {
  flex-shrink: 0;
  width: 14px;
}

.tree-toggle {
  display: inline-flex;
  flex-shrink: 0;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--alias-color-text-tertiary, #737373);
  cursor: pointer;
}

.cell-primary {
  font-weight: 500;
}

.btn-action-dots {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--alias-color-icon-tertiary, #737373);
  cursor: pointer;
}

.btn-action-dots:hover {
  background: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-icon-secondary, #404040);
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

@media (max-width: 960px) {
  .kv-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .group-header {
    flex-wrap: wrap;
  }
}
</style>
