<script setup lang="ts">
import { computed, ref, watch, onActivated } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Edit2, MoreVertical, Trash2 } from 'lucide-vue-next';
import ActivityLogSection from '../../components/common/ui/ActivityLogSection.vue';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import BaseAvatar from '../../components/common/ui/BaseAvatar.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseButton from '../../components/common/ui/BaseButton.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import ApprovalWorkflowRail, {
  type ApprovalWorkflowStep,
  type ApprovalStatusSummary
} from '../../components/common/workflow/ApprovalWorkflowRail.vue';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import { useToast } from '../../composables/useToast';
import { formatDisplayDate, todayIso } from '../../utils/dateFormat';
import {
  extensionRequestsStore,
  requestStateLabel,
  requestStateColor,
  getDisciplinaryOptions,
  isOptionListed,
  extensionDecisionOptions,
  evaluationDueDateOf,
  type ExtensionState,
  expireLapsedExtensions
} from './evaluationExceptionData';
import {
  findEmployee,
  findUnit,
  findPeriod,
  currentEmployeeId,
  isSelfApprovalBlocked,
  entityName,
  findDisciplinaryCase
} from './evaluationSharedData';
import {
  getPmsRecordActivityLogs,
  recordPmsActivityChange,
  removePmsRecordActivityLogs
} from './pmsActivityLogData';
import { appraisalsStore } from './appraisalData';
import { scorecardEvaluationsStore } from './scorecardEvaluationData';
import { getExtensionRequestLockInfo, getExtensionRequestDeleteBlocker } from './pmsReferenceGuards';

const LIST_PATH = '/pms/evaluation-exceptions';
const LIST_TAB = { path: LIST_PATH, query: { tab: 'extensions' } };

const route = useRoute();
const router = useRouter();
const { toast } = useToast();
const { confirmDelete } = useConfirmDelete();

const request = computed(() =>
  extensionRequestsStore.value.find((item) => item.id === Number(route.params.id)) ?? null
);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Evaluation Exceptions', to: LIST_TAB },
  { label: request.value ? request.value.code : 'Extension Request' }
]);

const period = computed(() => findPeriod(request.value?.performance_period_id));
const dueDate = computed(() => evaluationDueDateOf(request.value?.performance_period_id));
const isPending = computed(() => request.value?.request_state_lookup_value_id === 'submitted');
const lockInfo = computed(() => getExtensionRequestLockInfo(request.value?.id ?? 0));

const isSelfApproval = computed(() =>
  !!request.value && isSelfApprovalBlocked(period.value?.performance_framework_id, request.value.requested_by_employee_id)
);

// Who asked, and who or what the extra time is for.
const requester = computed(() => findEmployee(request.value?.requested_by_employee_id));
const requesterUnit = computed(() => findUnit(requester.value?.organization_unit_id));
const evaluatee = computed(() => findEmployee(request.value?.employee_id));
const evaluateeUnit = computed(() => findUnit(evaluatee.value?.organization_unit_id));
const scopeUnit = computed(() => findUnit(request.value?.organization_unit_id));

function worksAt(entityId: number | null | undefined, unitName: string | undefined) {
  return [entityName(entityId), unitName].filter(Boolean).join(' · ');
}

const railCollapsed = ref(false);
const decision = ref('');
const decisionError = ref('');
const decisionNote = ref('');
const noteError = ref('');
const grantedUntil = ref('');
const grantedError = ref('');
const disciplinaryCaseId = ref('');

function clearDecisionErrors() {
  decisionError.value = '';
  noteError.value = '';
  grantedError.value = '';
}

watch(
  () => request.value?.id,
  () => {
    decision.value = '';
    decisionNote.value = '';
    grantedUntil.value = request.value?.requested_until ?? '';
    disciplinaryCaseId.value = '';
    clearDecisionErrors();
  },
  { immediate: true }
);

// Penalty cases of the late evaluator.
const disciplinaryOptions = computed(() => {
  if (!request.value) {
    return [];
  }
  const options = getDisciplinaryOptions(request.value.requested_by_employee_id);
  const savedId = request.value.disciplinary_case_id;
  if (savedId && !isOptionListed(options, savedId)) {
    const saved = findDisciplinaryCase(savedId);
    if (saved) options.push({ value: String(saved.id), label: `${saved.code} · ${saved.summary}` });
  }
  return options;
});

const linkedDocuments = computed(() => {
  const id = request.value?.id;
  return [
    ...appraisalsStore.value
      .filter((item) => item.evaluation_extension_request_id === id)
      .map((item) => ({ key: `a-${item.id}`, code: item.code, to: `/pms/appraisals/${item.id}` })),
    ...scorecardEvaluationsStore.value
      .filter((item) => item.evaluation_extension_request_id === id)
      .map((item) => ({ key: `s-${item.id}`, code: item.code, to: `/pms/scorecard-evaluations/${item.id}` }))
  ];
});

const activityEntries = computed(() => getPmsRecordActivityLogs('extension_request', request.value?.id));

const approvalSteps = computed<ApprovalWorkflowStep[]>(() => {
  const current = request.value;
  if (!current) {
    return [];
  }
  const state = current.request_state_lookup_value_id;
  const granted = state === 'approved' || state === 'approved_with_penalty';
  const decider = findEmployee(current.decided_by_employee_id);
  return [
    {
      id: 'submit',
      title: 'Request Submitted',
      subtitle: findEmployee(current.requested_by_employee_id)?.name || 'Requester',
      state: 'done'
    },
    {
      id: 'decide',
      title: 'Extension Decision',
      subtitle: decider ? decider.name : 'Extension approver',
      timestamp: current.decided_at ? formatDisplayDate(current.decided_at) : undefined,
      remarks: current.decision_note || undefined,
      state: state === 'submitted' ? 'active' : state === 'rejected' ? 'error' : 'done'
    },
    {
      id: 'window',
      title: state === 'expired' ? 'Evaluation Window Closed' : 'Evaluation Window Reopened',
      subtitle: current.granted_until
        ? `${state === 'expired' ? 'Closed' : 'Open until'} ${formatDisplayDate(current.granted_until)}`
        : 'Late evaluations allowed until the granted date',
      state: granted ? 'done' : state === 'expired' ? 'error' : 'queued'
    }
  ];
});

const approvalOutcome = computed<ApprovalStatusSummary | null>(() => {
  const current = request.value;
  if (!current || isPending.value) {
    return null;
  }
  const state = current.request_state_lookup_value_id;
  const decider = findEmployee(current.decided_by_employee_id);
  const shared = {
    sealHeading: `${current.code} ${requestStateLabel(state)}`,
    sealMeta: current.decided_at ? formatDisplayDate(current.decided_at) : undefined,
    signatoryName: decider?.name,
    signatoryRole: decider?.title,
    quote: current.decision_note || undefined
  };
  if (state === 'rejected') {
    return {
      variant: 'rejected',
      sectionTitle: 'Extension Rejected',
      sectionDescription: 'The evaluation window stays closed for this request.',
      ...shared
    };
  }
  if (state === 'expired') {
    return {
      variant: 'returned',
      sectionTitle: 'Extension Expired',
      sectionDescription: 'The granted window has passed, so no new late evaluation can use it.',
      ...shared
    };
  }
  return {
    variant: 'approved',
    sectionTitle: 'Extension Granted',
    sectionDescription: current.granted_until
      ? `Late evaluations are allowed until ${formatDisplayDate(current.granted_until)}.`
      : 'Late evaluations are allowed under this request.',
    ...shared
  };
});

function submitDecision() {
  const current = request.value;
  if (!current || !isPending.value) {
    return;
  }
  if (isSelfApproval.value) {
    toast.error('Self-Approval Blocked', 'You cannot decide your own extension request.');
    return;
  }
  clearDecisionErrors();
  if (!decision.value) {
    decisionError.value = 'Select a decision.';
    return;
  }
  const isRejected = decision.value === 'rejected';
  if (!isRejected && !grantedUntil.value) {
    grantedError.value = 'Granted until date is required.';
  } else if (!isRejected && dueDate.value && grantedUntil.value <= dueDate.value) {
    grantedError.value = `Must be after the evaluation due date (${formatDisplayDate(dueDate.value)}).`;
  }
  if (!decisionNote.value.trim()) {
    noteError.value = 'Remark is required.';
  }
  if (grantedError.value || noteError.value) {
    return;
  }
  const state = decision.value as ExtensionState;
  current.request_state_lookup_value_id = state;
  current.granted_until = isRejected ? null : grantedUntil.value;
  current.disciplinary_case_id =
    state === 'approved_with_penalty' && disciplinaryCaseId.value
      ? Number(disciplinaryCaseId.value)
      : null;
  current.decision_note = decisionNote.value.trim();
  current.decided_by_employee_id = currentEmployeeId.value;
  current.decided_at = todayIso();
  recordPmsActivityChange({
    entityKind: 'extension_request',
    recordId: current.id,
    action: `decided ${requestStateLabel(state)}${current.granted_until ? ` until ${formatDisplayDate(current.granted_until)}` : ''}`,
    category: 'status'
  });
  toast.success('Decision Recorded', `${current.code} marked ${requestStateLabel(state)}.`);
}

function editRequest() {
  const current = request.value;
  if (!current) {
    return;
  }
  if (lockInfo.value.locked) {
    toast.error(`Cannot Edit ${current.code}`, lockInfo.value.reason);
    return;
  }
  if (!isPending.value) {
    toast.error(`Cannot Edit ${current.code}`, 'Only a submitted request can be edited.');
    return;
  }
  router.push({ path: LIST_PATH, query: { tab: 'extensions', edit: String(current.id) } });
}

async function deleteRequest() {
  const current = request.value;
  if (!current) {
    return;
  }
  const blocker = getExtensionRequestDeleteBlocker(current.id);
  if (blocker) {
    toast.error(`Cannot Delete ${current.code}`, blocker);
    return;
  }
  if (await confirmDelete({ entityType: 'Extension Request', entityName: current.code })) {
    const { id, code } = current;
    await router.push(LIST_TAB);
    extensionRequestsStore.value = extensionRequestsStore.value.filter((item) => item.id !== id);
    removePmsRecordActivityLogs('extension_request', [id]);
    toast.success('Request Deleted', `${code} removed.`);
  }
}

// Edit and Delete stay clickable on granted requests so the click can explain why it is blocked.
const menuItems = computed<DropdownMenuItem[]>(() => [
  { key: 'edit', label: 'Edit', icon: Edit2, onClick: editRequest },
  { key: 'delete', label: 'Delete', icon: Trash2, tone: 'danger', onClick: deleteRequest }
]);

// Pages are kept alive, so this runs on every visit, not only the first.
onActivated(() => {
  expireLapsedExtensions();
});
</script>

<template>
  <div class="detail-page">
    <div class="detail-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template v-if="request" #badge>
          <BaseBadge :color="requestStateColor(request.request_state_lookup_value_id)" size="sm" rounded="pill">
            {{ requestStateLabel(request.request_state_lookup_value_id) }}
          </BaseBadge>
        </template>
      </AppBreadcrumb>
      <div v-if="request" class="top-actions">
        <BaseDropdownMenu :items="menuItems" align="right" minWidth="196px">
          <template #trigger="{ toggle }">
            <BaseButton variant="secondary-gray" size="sm" :iconOnly="true" aria-label="More actions" @click="toggle">
              <MoreVertical :size="16" />
            </BaseButton>
          </template>
        </BaseDropdownMenu>
      </div>
    </div>

    <section v-if="!request" class="detail-card">
      <BaseAlert
        type="subtle"
        status="warning"
        title="Extension Request Not Found"
        description="The requested extension request could not be found."
      />
    </section>

    <div v-else class="split-layout" :class="{ 'is-rail-collapsed': railCollapsed }">
      <div class="dossier-main">
      <section class="detail-card people-card" :class="{ 'people-card--single': !evaluatee }">
        <div class="person-block">
          <span class="kv-label">Requested By</span>
          <div class="person-row">
            <BaseAvatar :src="requester?.avatar" :name="requester?.name" :placeholder="!requester?.avatar" size="2xl" />
            <div class="person-text">
              <span class="person-name">{{ requester?.name || '—' }}</span>
              <span v-if="requester" class="person-meta tabular-nums">
                {{ requester.code }}
                <BaseBadge v-if="evaluatee" color="blue" size="sm" rounded="pill">{{ requester.title }}</BaseBadge>
              </span>
              <span v-if="requester && evaluatee" class="person-sub">{{ worksAt(requester.entity_id, requesterUnit?.name) }}</span>
            </div>
            <!-- Alone in the card, the requester's title and workplace sit on the right. -->
            <div v-if="requester && !evaluatee" class="person-aside">
              <BaseBadge color="blue" size="sm" rounded="pill">{{ requester.title }}</BaseBadge>
              <span class="person-sub">{{ worksAt(requester.entity_id, requesterUnit?.name) }}</span>
            </div>
          </div>
        </div>
        <div v-if="evaluatee" class="person-block person-block--divided">
          <span class="kv-label">Requested For</span>
          <div class="person-row">
            <BaseAvatar :src="evaluatee.avatar" :name="evaluatee.name" :placeholder="!evaluatee.avatar" size="2xl" />
            <div class="person-text">
              <span class="person-name">{{ evaluatee.name }}</span>
              <span class="person-meta tabular-nums">
                {{ evaluatee.code }}
                <BaseBadge color="blue" size="sm" rounded="pill">{{ evaluatee.title }}</BaseBadge>
              </span>
              <span class="person-sub">{{ worksAt(evaluatee.entity_id, evaluateeUnit?.name) }}</span>
            </div>
          </div>
        </div>
      </section>

      <section class="detail-card">
        <div class="hero-title-group">
          <h1 class="hero-title">Evaluation Extension</h1>
          <p class="hero-subtitle">{{ period?.name || '—' }}</p>
        </div>

        <div class="kv-grid">
          <div v-if="!evaluatee" class="kv-item kv-span-all">
            <span class="kv-label">Requested For</span>
            <span class="kv-value kv-links tabular-nums">
              {{ scopeUnit ? `${scopeUnit.name} · ${scopeUnit.code}` : 'All Units' }}
              <BaseBadge color="indigo" size="sm" rounded="pill">
                {{ scopeUnit ? 'Everyone in the Unit' : 'Everyone in the Period' }}
              </BaseBadge>
            </span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Entity</span>
            <span class="kv-value">{{ entityName(request.entity_id) }}</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Evaluation Due</span>
            <span class="kv-value tabular-nums">{{ dueDate ? formatDisplayDate(dueDate) : '—' }}</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Asked Until</span>
            <span class="kv-value tabular-nums">{{ formatDisplayDate(request.requested_until) }}</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Granted Until</span>
            <span class="kv-value tabular-nums">
              {{ request.granted_until ? formatDisplayDate(request.granted_until) : '—' }}
            </span>
          </div>
          <div v-if="linkedDocuments.length > 0" class="kv-item kv-span-all">
            <span class="kv-label">Used By</span>
            <span class="kv-value kv-links tabular-nums">
              <RouterLink v-for="doc in linkedDocuments" :key="doc.key" class="kv-link" :to="doc.to">
                {{ doc.code }}
              </RouterLink>
            </span>
          </div>
          <div v-if="request.disciplinary_case_id" class="kv-item kv-span-all">
            <span class="kv-label">Disciplinary Case</span>
            <span class="kv-value tabular-nums">
              {{ findDisciplinaryCase(request.disciplinary_case_id)?.code || '—' }} · {{ findDisciplinaryCase(request.disciplinary_case_id)?.summary || '' }}
            </span>
          </div>
          <div class="kv-item kv-span-all">
            <span class="kv-label">Reason</span>
            <span class="kv-value kv-value--text">{{ request.reason }}</span>
          </div>
        </div>
      </section>

      <ActivityLogSection :entries="activityEntries" />
      </div>
      <ApprovalWorkflowRail
        v-model:collapsed="railCollapsed"
        v-model:resolution="decision"
        v-model:remark="decisionNote"
        :can-decide="isPending"
        decision-title="Extension Decision"
        decision-description="Approve, approve with a penalty, or reject this request. A remark is required."
        :resolution-options="extensionDecisionOptions"
        :resolution-error="decisionError"
        :remark-error="noteError"
        :destructive-resolutions="['rejected']"
        :submit-disabled="isSelfApproval"
        submit-disabled-reason="You cannot decide your own extension request."
        :status-summary="approvalOutcome"
        steps-title="Extension Steps"
        steps-subtitle="From request to the reopened evaluation window."
        :steps="approvalSteps"
        @submit="submitDecision"
      >
        <template #decision-extra>
          <FormInput
            v-if="decision !== 'rejected'"
            v-model="grantedUntil"
            type="date"
            label="Granted Until"
            required
            :error="grantedError"
          />
          <FormSelect
            v-if="decision === 'approved_with_penalty'"
            v-model="disciplinaryCaseId"
            label="Disciplinary Case"
            placeholder="Select Case"
            clearable
            :options="disciplinaryOptions"
            hint="Penalty cases of the requester."
          />
        </template>
      </ApprovalWorkflowRail>
    </div>
  </div>
</template>

<style scoped>
.detail-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  width: 100%;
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
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.detail-card {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 24px;
  border: 1px solid var(--alias-color-border-subtle);
  border-radius: var(--alias-radius-2xl);
  background-color: var(--alias-color-background-surface-elevated);
}

.people-card {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 24px;
}

.people-card--single {
  grid-template-columns: minmax(0, 1fr);
}

.person-block {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

.person-block--divided {
  padding-left: 24px;
  border-left: 1px solid var(--alias-color-border-subtle);
}

.person-aside {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 6px;
  margin-left: auto;
  min-width: 0;
  text-align: right;
}

.person-row {
  display: flex;
  align-items: center;
  gap: 16px;
  min-width: 0;
}

.person-text {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.person-name {
  color: var(--alias-color-text-secondary);
  font-size: var(--qmt-font-size-lg);
  font-weight: 600;
  line-height: 24px;
}

.person-meta {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  color: var(--alias-color-text-tertiary);
  font-size: var(--qmt-font-size-sm);
  line-height: 18px;
}

.person-sub {
  color: var(--alias-color-text-tertiary);
  font-size: var(--qmt-font-size-sm);
  line-height: 18px;
}

.hero-title-group,
.section-head {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.hero-title {
  margin: 0;
  color: var(--alias-color-text-secondary);
  font-size: var(--qmt-font-size-xl);
  font-weight: 600;
  line-height: 26px;
}

.section-title {
  margin: 0;
  color: var(--alias-color-text-secondary);
  font-size: var(--qmt-font-size-md);
  font-weight: 600;
  line-height: 20px;
}

.hero-subtitle,
.section-subtitle {
  margin: 0;
  color: var(--alias-color-text-tertiary);
  font-size: var(--qmt-font-size-sm);
  font-weight: 400;
  line-height: 18px;
}

.kv-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20px;
}

.kv-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.kv-span-all {
  grid-column: 1 / -1;
}

.kv-label {
  color: var(--alias-color-text-tertiary);
  font-size: var(--qmt-font-size-xs);
  font-weight: 500;
}

.kv-value {
  color: var(--alias-color-text-secondary);
  font-size: var(--qmt-font-size-md);
  font-weight: 500;
  line-height: 20px;
}

.kv-value--text {
  font-weight: 400;
}

.kv-links {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 12px;
}

.kv-link {
  color: var(--alias-color-text-brand-primary);
  text-decoration: none;
}

.kv-link:hover {
  text-decoration: underline;
}

.split-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 360px;
  gap: 24px;
  align-items: start;
}

.split-layout.is-rail-collapsed {
  grid-template-columns: minmax(0, 1fr) 68px;
}

.dossier-main {
  display: flex;
  flex-direction: column;
  gap: 20px;
  min-width: 0;
}

.rail-action {
  width: 100%;
}

@media (max-width: 1120px) {
  .split-layout,
  .split-layout.is-rail-collapsed {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 960px) {
  .people-card {
    grid-template-columns: 1fr;
  }

  .person-block--divided {
    padding-left: 0;
    padding-top: 20px;
    border-left: none;
    border-top: 1px solid var(--alias-color-border-subtle);
  }

  .kv-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 560px) {
  .kv-grid {
    grid-template-columns: 1fr;
  }

  .person-row {
    flex-wrap: wrap;
  }

  .person-aside {
    align-items: flex-start;
    margin-left: 0;
    text-align: left;
  }
}
</style>
