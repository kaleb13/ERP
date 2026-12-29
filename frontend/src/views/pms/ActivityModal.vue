<!-- An activity opened from its card: one vertical view, with every action in the 3-dot menu. -->
<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { ExternalLink, Flag, MoreVertical } from 'lucide-vue-next';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseAvatar from '../../components/common/ui/BaseAvatar.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseTooltip from '../../components/common/ui/BaseTooltip.vue';
import FormToggle from '../../components/common/forms/FormToggle.vue';
import FormFileUpload from '../../components/common/forms/FormFileUpload.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import BaseModal from '../../components/common/overlays/BaseModal.vue';
import { evaluationCriteriaSetsStore } from './evaluationCriteriaSetData';
import { formatDisplayDate, formatDisplayDateRange } from '../../utils/dateFormat';
import {
  getEmployeeRefById,
  getPeriodRefById,
  measurePolarityOptions,
  measureScoringOptions,
  measureUnitOptions,
  pmsInitiativesCatalog,
  scorecardObjectivesStore,
  SIGNED_IN_EMPLOYEE_ID,
  scorecardsStore
} from './scorecardData';
import { dueText, scorecardPlanPath, targetMetText } from './useActivityActions';
import {
  activityEvidenceStore,
  signedInName,
  waitingForEvidence,
  activityAchievement,
  doneBlocker,
  dueTarget,
  getActivityAssignments,
  getActivityRoleLabel,
  getActivityStateColor,
  getActivityStateLabel,
  getActivityTargets,
  getBucketLabel,
  getImprovementPlanAction,
  getMeasureRefName,
  getPassedDownActivities,
  isEnteredByOthers,
  myRoleOn,
  isAddedUp,
  isLateActivity,
  isOpenActivity,
  possibleActivityStates,
  reportableTarget,
  reportedActual,
  resolveActivityAnchorDisplay,
  resolveActivityOwnerLabel,
  resolveAssignmentPartyDisplay,
  scorecardActivitiesStore,
  todayIso,
  type ScorecardActivityRecord,
  type ScorecardActivityTargetRecord
} from './actionPlanData';

const props = defineProps<{
  activityId: number | null;
  menu: (a: ScorecardActivityRecord) => DropdownMenuItem[];
}>();
const emit = defineEmits<{
  (e: 'update:activityId', id: number | null): void;
  (e: 'status', a: ScorecardActivityRecord, anchorEl: HTMLElement): void;
  (e: 'report', a: ScorecardActivityRecord, target: ScorecardActivityTargetRecord): void;
}>();

const find = (id: number | null) => scorecardActivitiesStore.value.find((a) => a.id === id) ?? null;
const activity = computed(() => find(props.activityId));
const close = () => emit('update:activityId', null);

const card = computed(() => scorecardsStore.value.find((s) => s.id === activity.value?.scorecard_id));
const targets = computed(() => (activity.value ? getActivityTargets(activity.value.id) : []));
const due = computed(() => (activity.value ? dueTarget(activity.value) : undefined));
const steps = computed(() => scorecardActivitiesStore.value.filter((a) => a.parent_id === props.activityId && a.state === 'active'));
const passedDown = computed(() => (activity.value ? getPassedDownActivities(activity.value.id) : []));
const carriedFrom = computed(() => find(activity.value?.carried_from_activity_id ?? null));
const continuedBy = computed(() => scorecardActivitiesStore.value.find((a) => a.carried_from_activity_id === props.activityId) ?? null);

const number = (n: number | null) => n?.toLocaleString() ?? '—';
const percent = (n: number | null) => (n === null ? '—' : `${n}%`);
const figures = computed(() => {
  const a = activity.value;
  if (!a) return [];
  const result = reportedActual(a.id);
  return [
    { label: 'Total Target', value: number(a.target_value) },
    {
      label: 'Total Result',
      value: result === null ? 'None yet' : number(result),
      // The real figure, also above 100%
      note: targetMetText(activityAchievement(result, a.target_value, a.polarity), a.polarity)
    },
    { label: 'Weight', value: percent(a.weight_percent) }
  ];
});

const objective = computed(
  () => scorecardObjectivesStore.value.find((o) => o.id === activity.value?.scorecard_objective_id)?.name ?? ''
);
const initiative = computed(
  () => pmsInitiativesCatalog.find((i) => i.id === activity.value?.strategic_initiative_id)?.name ?? ''
);
const improvement = computed(() => getImprovementPlanAction(activity.value?.performance_improvement_plan_action_id));
const survey = computed(
  () => evaluationCriteriaSetsStore.value.find((c) => c.id === activity.value?.collection_criteria_set_id)?.name ?? ''
);
const optionLabel = (options: { value: unknown; label: string }[], value: string | null) =>
  options.find((o) => o.value === value)?.label ?? '—';

/** Reported, locked or corrected, and by whom; empty while open. */
function targetStatus(t: ScorecardActivityTargetRecord): string {
  const by = (label: string, id: number | null) => [label, getEmployeeRefById(id)?.name].filter(Boolean).join(' by ');
  if (t.corrected_at) return by('Corrected', t.corrected_by_employee_id);
  if (t.locked_at) return by('Locked', t.locked_by_employee_id);
  return t.reported_at ? by('Reported', t.reported_by_employee_id) : '';
}

const metText = (t: ScorecardActivityTargetRecord) =>
  targetMetText(activityAchievement(t.actual_value, t.target_value, activity.value?.polarity ?? null), activity.value?.polarity ?? null);

/** Someone who supports or answers for the work: say who does it, what is asked of them, and what the role note adds. */
const enteredByOthers = computed(() => activity.value !== null && isEnteredByOthers(activity.value, SIGNED_IN_EMPLOYEE_ID));
const myPart = computed(() => {
  if (!activity.value || !enteredByOthers.value) return null;
  const role = myRoleOn(activity.value, SIGNED_IN_EMPLOYEE_ID);
  const me = getEmployeeRefById(SIGNED_IN_EMPLOYEE_ID);
  const note = getActivityAssignments(activity.value.id).find(
    (a) => a.role === role && (a.employee_id === me?.id || a.job_position_id === me?.job_position_id)
  )?.note;
  const support = role === 'support';
  const text = `${resolveActivityOwnerLabel(activity.value)} does this work and enters the result. ${
    support ? 'You help with it, and can attach documents.' : 'You check it and answer for it.'
  }`;
  return { title: support ? 'You Are Supporting' : 'You Are Accountable', text: note ? `${text} Your part: ${plain(note)}` : text };
});

function reportBlocker(t: ScorecardActivityTargetRecord): string {
  if (activity.value?.state === 'inactive') return 'This activity is inactive.';
  if (activity.value && enteredByOthers.value) return `${resolveActivityOwnerLabel(activity.value)} enters this result.`;
  if (isAddedUp(t)) return 'This result adds up from the activities passed down.';
  return t.bucket_start > todayIso() ? `It starts on ${formatDisplayDate(t.bucket_start)}.` : '';
}

/** A long list shows only the target to work on now. */
const showAll = ref(false);
watch(() => props.activityId, () => (showAll.value = false));
const shownTargets = computed(() => {
  if (showAll.value || targets.value.length <= 3 || !activity.value) return targets.value;
  const now = reportableTarget(activity.value) ?? targets.value.find((t) => t.actual_value === null) ?? targets.value[targets.value.length - 1];
  return [now];
});
const addTargets = computed(() => {
  const item = activity.value && props.menu(activity.value).find((m) => m.key === 'targets');
  return item && !item.disabled ? item : null;
});

const people = computed(() =>
  activity.value ? getActivityAssignments(activity.value.id).map((a) => ({ ...a, party: resolveAssignmentPartyDisplay(a) })) : []
);
const evidence = computed({
  get: () => activityEvidenceStore.value[props.activityId ?? 0] ?? [],
  set: (files) => {
    if (props.activityId) activityEvidenceStore.value[props.activityId] = files;
  }
});

/** The person who answers for the work checks its proof, so they do not attach it themselves. */
const evidenceBlocker = computed(() => {
  if (!activity.value) return '';
  if (!isOpenActivity(activity.value)) return 'This activity is closed, so its evidence cannot change.';
  return myRoleOn(activity.value, SIGNED_IN_EMPLOYEE_ID) === 'accountable'
    ? `${resolveActivityOwnerLabel(activity.value)} attaches the evidence. You check it.`
    : '';
});
const evidencePart = ref<HTMLElement | null>(null);
const showEvidence = () => evidencePart.value?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
defineExpose({ showEvidence });

const plain = (html: string | null) => (html ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
</script>

<template>
  <BaseModal :show="Boolean(activity)" size="xl" @close="close">
    <template v-if="activity" #header>
      <div class="activity-head">
        <div class="activity-title">
          <h3 class="activity-name">{{ activity.name }}</h3>
          <BaseBadge
            :color="getActivityStateColor(activity.activity_state)"
            size="sm"
            :clickable="possibleActivityStates(activity).length > 0"
            :title="possibleActivityStates(activity).length ? 'Click to change status' : undefined"
            @click="(e: MouseEvent) => activity && emit('status', activity, e.currentTarget as HTMLElement)"
          >
            {{ getActivityStateLabel(activity.activity_state) }}
          </BaseBadge>
        </div>
        <p class="muted">{{ resolveActivityAnchorDisplay(activity).title }}</p>
      </div>
    </template>
    <template v-if="activity" #header-actions>
      <BaseDropdownMenu :items="menu(activity)" align="right" minWidth="184px">
        <template #trigger="{ toggle }">
          <button type="button" class="btn-action-dots" aria-label="More actions" @click.stop="toggle">
            <MoreVertical :size="18" />
          </button>
        </template>
      </BaseDropdownMenu>
    </template>

    <div v-if="activity" class="activity-main">
      <BaseAlert
        v-if="myPart"
        type="subtle"
        status="info"
        :title="myPart.title"
        :description="myPart.text"
      />

      <BaseAlert
        v-if="doneBlocker(activity) && isOpenActivity(activity)"
        type="subtle"
        status="warning"
        :title="enteredByOthers ? 'Waiting for Evidence' : 'Evidence Needed'"
        :description="
          enteredByOthers
            ? waitingForEvidence(activity)
            : 'Attach at least one document before this activity can be marked Done.'
        "
      >
        <template v-if="!enteredByOthers" #button>
          <AppButton variant="secondary-gray" size="sm" @click="showEvidence">Attach Document</AppButton>
        </template>
      </BaseAlert>

      <BaseAlert
        v-if="activity.activity_state === 'delayed'"
        type="subtle"
        status="warning"
        title="Activity Delayed"
        description="Check the problems and solutions below, then report progress or carry it over."
      />
      <BaseAlert
        v-if="carriedFrom"
        type="subtle"
        status="info"
        :title="`Carried From ${carriedFrom.name}`"
        :description="plain(activity.carry_reason)"
      />
      <BaseAlert
        v-if="continuedBy"
        type="subtle"
        status="info"
        title="Continued in a Later Period"
        :description="continuedBy.name"
      >
        <template #button>
          <AppButton variant="secondary-gray" size="sm" @click="emit('update:activityId', continuedBy.id)">
            Open Activity
            <template #icon-right><ExternalLink :size="14" /></template>
          </AppButton>
        </template>
      </BaseAlert>

      <!-- First: this is where the person enters the result -->
      <section>
        <div class="block-head">
          <h4 class="block-title">Targets</h4>
          <button v-if="targets.length > 3" type="button" class="text-link" @click="showAll = !showAll">
            {{ showAll ? 'Show Less' : `Show All ${targets.length}` }}
          </button>
        </div>
        <div v-if="!targets.length" class="target target-none">
          <span class="muted">No targets yet, so there is no result to enter.</span>
          <AppButton v-if="addTargets" variant="secondary-gray" size="sm" @click="addTargets.onClick?.()">Add Targets</AppButton>
        </div>
        <ul v-else class="lines">
          <li v-for="t in shownTargets" :key="t.id" class="target-item">
            <div class="target">
              <div class="stack target-when">
                <span class="value">{{ getBucketLabel(t.bucket) }}</span>
                <span class="muted tabular-nums">{{ formatDisplayDateRange(t.bucket_start, t.bucket_end) }}</span>
              </div>
              <div class="stack">
                <span class="muted">Target</span>
                <span class="value tabular-nums">{{ number(t.target_value) }}</span>
              </div>
              <div class="stack">
                <span class="muted">Result</span>
                <span class="value tabular-nums">{{ t.actual_value === null ? 'None yet' : number(t.actual_value) }}</span>
                <span v-if="metText(t)" class="muted tabular-nums">{{ metText(t) }}</span>
              </div>
              <BaseTooltip :text="reportBlocker(t)" :disabled="!reportBlocker(t)">
                <AppButton
                  :variant="t.actual_value === null ? 'primary' : 'secondary-gray'"
                  size="sm"
                  :disabled="Boolean(reportBlocker(t))"
                  @click="emit('report', activity, t)"
                >
                  <template v-if="due?.id === t.id" #icon-left><Flag :size="14" /></template>
                  {{ t.locked_at ? 'Correct Result' : t.actual_value === null ? 'Enter Result' : 'Edit Result' }}
                </AppButton>
              </BaseTooltip>
            </div>
            <p v-if="targetStatus(t)" class="muted">{{ targetStatus(t) }}</p>
            <p v-if="t.problems" class="muted">Problem: {{ t.problems }}</p>
            <p v-if="t.solutions" class="muted">Solution: {{ t.solutions }}</p>
          </li>
        </ul>
      </section>

      <dl v-if="targets.length !== 1" class="figures">
        <div v-for="f in figures" :key="f.label" class="figure">
          <dt class="muted">{{ f.label }}</dt>
          <dd class="figure-value tabular-nums">{{ f.value }}</dd>
          <dd v-if="f.note" class="muted tabular-nums">{{ f.note }}</dd>
        </div>
      </dl>

      <BaseCollapsible title="Details" radius="md">
        <div class="facts">
          <div v-if="activity.start_date && !activity.is_continuous" class="fact">
            <span class="muted">Start Date</span>
            <span class="value tabular-nums">{{ formatDisplayDate(activity.start_date) }}</span>
          </div>
          <div class="fact">
            <span class="muted">Due Date</span>
            <span class="value tabular-nums" :class="{ 'is-late': isLateActivity(activity) }">{{ dueText(activity) }}</span>
          </div>
          <div v-if="card" class="fact">
            <span class="muted">Scorecard</span>
            <router-link :to="scorecardPlanPath(card.id)" class="text-link">{{ card.name }}</router-link>
          </div>
          <div v-if="card" class="fact">
            <span class="muted">Period</span>
            <span class="value">{{ getPeriodRefById(card.performance_period_id)?.name ?? '—' }}</span>
          </div>
          <div class="fact">
            <span class="muted">Owner</span>
            <span class="value">{{ resolveActivityOwnerLabel(activity) }}</span>
          </div>
          <div v-if="plain(activity.means_of_verification)" class="fact">
            <span class="muted">Verification</span>
            <span class="value">{{ plain(activity.means_of_verification) }}</span>
          </div>
          <div v-if="find(activity.parent_id)" class="fact">
            <span class="muted">Parent Activity</span>
            <button type="button" class="text-link" @click="emit('update:activityId', activity.parent_id)">
              {{ find(activity.parent_id)?.name }}
            </button>
          </div>
          <div v-if="objective" class="fact">
            <span class="muted">Objective</span>
            <span class="value">{{ objective }}</span>
          </div>
          <div v-if="initiative" class="fact">
            <span class="muted">Initiative</span>
            <span class="value">{{ initiative }}</span>
          </div>
          <div v-if="find(activity.parent_scorecard_activity_id)" class="fact">
            <span class="muted">Activity Above</span>
            <button type="button" class="text-link" @click="emit('update:activityId', activity.parent_scorecard_activity_id)">
              {{ find(activity.parent_scorecard_activity_id)?.name }}
            </button>
          </div>
          <div v-if="improvement" class="fact">
            <span class="muted">Improvement Plan Action</span>
            <span class="value">{{ improvement.name }} ({{ improvement.plan_code }})</span>
          </div>
          <div v-if="survey" class="fact">
            <span class="muted">Survey or Checklist</span>
            <span class="value">{{ survey }}</span>
          </div>
          <div class="fact">
            <span class="muted">Evidence</span>
            <FormToggle
              :model-value="Boolean(activity.requires_evidence)"
              size="sm"
              disabled
              :label="activity.requires_evidence ? 'Yes' : 'No'"
            />
          </div>
        </div>
      </BaseCollapsible>

      <section v-if="plain(activity.remark)">
        <h4 class="block-title">Note</h4>
        <p class="value">{{ plain(activity.remark) }}</p>
      </section>

      <section v-if="steps.length">
        <h4 class="block-title">Steps</h4>
        <ul class="lines">
          <li v-for="step in steps" :key="step.id" class="line">
            <button type="button" class="line-main" @click="emit('update:activityId', step.id)">
              <span class="value">{{ step.name }}</span>
              <span class="muted tabular-nums">{{ dueText(step) }}</span>
            </button>
            <BaseBadge :color="getActivityStateColor(step.activity_state)" size="sm">
              {{ getActivityStateLabel(step.activity_state) }}
            </BaseBadge>
          </li>
        </ul>
      </section>

      <section v-if="passedDown.length">
        <h4 class="block-title">Passed Down</h4>
        <ul class="lines">
          <li v-for="a in passedDown" :key="a.id" class="line">
            <button type="button" class="line-main" @click="emit('update:activityId', a.id)">
              <span class="value">{{ resolveActivityOwnerLabel(a) }}</span>
              <span class="muted tabular-nums">{{ number(reportedActual(a.id) ?? 0) }} of {{ number(a.target_value) }}</span>
            </button>
            <BaseBadge :color="getActivityStateColor(a.activity_state)" size="sm">
              {{ getActivityStateLabel(a.activity_state) }}
            </BaseBadge>
          </li>
        </ul>
      </section>

      <div ref="evidencePart">
      <BaseTooltip block :text="evidenceBlocker" :disabled="!evidenceBlocker">
        <FormFileUpload
          v-model="evidence"
          label="Evidence"
          :hide-dropzone-when-filled="false"
          :disabled="Boolean(evidenceBlocker)"
          :uploaded-by="signedInName()"
        />
      </BaseTooltip>
      </div>

      <BaseCollapsible v-if="people.length" title="Roles" :default-open="true" radius="md">
        <div class="facts">
          <div v-for="p in people" :key="p.id" class="person">
            <BaseAvatar :src="p.party.avatar" :name="p.party.name" size="xs" shape="circle" />
            <div class="stack">
              <span class="value">{{ p.party.name }}</span>
              <span class="muted">{{ getActivityRoleLabel(p.role) }}{{ p.note ? ` · ${p.note}` : '' }}</span>
            </div>
          </div>
        </div>
      </BaseCollapsible>

      <BaseCollapsible title="Scoring" radius="md">
        <div class="facts">
          <div class="fact">
            <span class="muted">Weight</span>
            <span class="value tabular-nums">{{ percent(activity.weight_percent) }}</span>
          </div>
          <div class="fact">
            <span class="muted">Unit</span>
            <span class="value">{{ optionLabel(measureUnitOptions, activity.unit) }}</span>
          </div>
          <div class="fact">
            <span class="muted">Polarity</span>
            <span class="value">{{ optionLabel(measurePolarityOptions, activity.polarity) }}</span>
          </div>
          <div class="fact">
            <span class="muted">Method</span>
            <span class="value">{{ optionLabel(measureScoringOptions, activity.scoring_method) }}</span>
          </div>
          <div class="fact">
            <span class="muted">Measure</span>
            <span class="value">{{ getMeasureRefName(activity.scorecard_measure_id) }}</span>
          </div>
        </div>
      </BaseCollapsible>

      <section v-if="activity.logs.length">
        <h4 class="block-title">Activity Log</h4>
        <ol class="log">
          <li v-for="entry in activity.logs" :key="entry.id" class="log-entry">
            {{ entry.actor }} {{ entry.action }} — {{ formatDisplayDate(entry.changed_at) }}
          </li>
        </ol>
      </section>
    </div>
  </BaseModal>
</template>

<style scoped>
.activity-head {
  min-width: 0;
}

.activity-title {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}

.activity-name {
  margin: 0;
  font-size: var(--qmt-font-size-xl, 18px);
  font-weight: 600;
  line-height: 26px;
  color: var(--alias-color-text-secondary, #404040);
}

.muted {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 18px;
  color: var(--alias-color-text-tertiary, #737373);
}

.value {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  line-height: 20px;
  color: var(--alias-color-text-secondary, #404040);
}

.value.is-late {
  color: var(--alias-color-text-error, #c10007);
}

.activity-main {
  display: flex;
  flex-direction: column;
  gap: 24px;
  min-width: 0;
}

.facts {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px 20px;
}

.fact {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
}

.person {
  display: flex;
  align-items: center;
  gap: 8px;
}

.stack {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  min-width: 0;
}

.figures {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin: 0;
  padding: 16px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
}

.figure-value {
  margin: 4px 0 0;
  font-size: var(--qmt-font-size-xl, 18px);
  font-weight: 600;
  line-height: 26px;
  color: var(--alias-color-text-secondary, #404040);
}

.block-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
}

.block-head .block-title {
  margin: 0;
}

.target {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1.5fr) auto;
  align-items: center;
  gap: 12px 16px;
}

.target-item {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 16px;
}

.target-item + .target-item {
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.target-none {
  grid-template-columns: minmax(0, 1fr) auto;
  padding: 16px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
}

.log {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.log-entry {
  position: relative;
  padding-left: 20px;
  font-size: var(--qmt-font-size-md, 14px);
  line-height: 20px;
  color: var(--alias-color-text-tertiary, #737373);
}

.log-entry::before {
  position: absolute;
  top: 6px;
  left: 0;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--alias-color-icon-tertiary, #737373);
  content: '';
}

.log-entry:first-child::before {
  background: var(--alias-color-icon-secondary, #404040);
}

.block-title {
  margin: 0 0 8px;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  line-height: 20px;
  color: var(--alias-color-text-secondary, #404040);
}

.lines {
  margin: 0;
  padding: 0;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  list-style: none;
}

.line {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 16px;
}

.line + .line {
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.line-main {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  padding: 0;
  border: none;
  background: transparent;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.line-main:hover .value,
.text-link:hover {
  text-decoration: underline;
}

.text-link {
  text-decoration: none;
  padding: 0;
  border: none;
  background: transparent;
  font: inherit;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  text-align: left;
  color: var(--alias-color-text-brand-primary, #0b529c);
  cursor: pointer;
}

.line-main:focus-visible,
.text-link:focus-visible {
  outline: 2px solid var(--alias-color-background-brand-blue, #0b529c);
  outline-offset: 2px;
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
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
  color: var(--alias-color-icon-secondary, #404040);
  cursor: pointer;
}

.btn-action-dots:hover {
  background: var(--alias-color-background-hover, #f5f5f5);
}

@media (max-width: 768px) {
  .facts,
  .figures {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .target:not(.target-none) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .target-when,
  .target > :last-child {
    grid-column: 1 / -1;
  }

  .target-none > :last-child {
    grid-column: auto;
  }
}
</style>
