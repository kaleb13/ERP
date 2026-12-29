<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Ban, Edit2, MoreVertical, Trash2 } from 'lucide-vue-next';
import ActivityLogSection from '../../components/common/ui/ActivityLogSection.vue';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseButton from '../../components/common/ui/BaseButton.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseModal from '../../components/common/overlays/BaseModal.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import FormFileUpload from '../../components/common/forms/FormFileUpload.vue';
import ApprovalWorkflowRail, {
  type ApprovalWorkflowStep,
  type ApprovalResolutionOption,
  type ApprovalStatusSummary
} from '../../components/common/workflow/ApprovalWorkflowRail.vue';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import { WITHDRAW_LOG_PREFIX } from './evaluationStatusMenus';
import { useToast } from '../../composables/useToast';
import { formatDisplayDate, todayIso } from '../../utils/dateFormat';
import {
  specialCasesStore,
  caseTypeLabel,
  treatmentLabel,
  summariseAppliedCases,
  caseStateLabel,
  caseStateColor,
  canMoveCase,
  needsPreviousOffice,
  formatOneDecimal,
  type SpecialCaseState
} from './evaluationExceptionData';
import {
  findEmployee,
  findPeriod,
  currentEmployeeId,
  isSelfApprovalBlocked,
  findLeaveRequest,
  findEmployeeMovement,
  getFrameworkPolicy,
  workflowRefs,
  entityName
} from './evaluationSharedData';
import {
  getPmsRecordActivityLogs,
  recordPmsActivityChange,
  removePmsRecordActivityLogs
} from './pmsActivityLogData';
import { appraisalsStore, describeAppraisalEffect, findPreviousAppraisal } from './appraisalData';
import { getSpecialCaseLockInfo, getSpecialCaseDeleteBlocker } from './pmsReferenceGuards';

const LIST_PATH = '/pms/evaluation-exceptions';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();
const { confirmDelete } = useConfirmDelete();

const specialCase = computed(() =>
  specialCasesStore.value.find((item) => item.id === Number(route.params.id)) ?? null
);

const workflow = computed(() => workflowRefs.find((item) => item.id === specialCase.value?.workflow_id) ?? null);

// Months served against the framework's minimum for a normal evaluation.
const serviceCheck = computed(() => {
  const current = specialCase.value;
  if (!current || current.qualifying_service_months === null) return '';
  const minimum = getFrameworkPolicy(findPeriod(current.performance_period_id)?.performance_framework_id).min_service_months;
  return current.qualifying_service_months < minimum
    ? `Below the ${formatOneDecimal(minimum)}-month minimum for a normal evaluation.`
    : `Meets the ${formatOneDecimal(minimum)}-month minimum.`;
});

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Evaluation Exceptions', to: LIST_PATH },
  { label: specialCase.value ? specialCase.value.code : 'Special Case' }
]);

const employee = computed(() => findEmployee(specialCase.value?.employee_id));
const period = computed(() => findPeriod(specialCase.value?.performance_period_id));

const railCollapsed = ref(false);
const decision = ref('');
const decisionError = ref('');
const decisionNote = ref('');

watch(
  () => specialCase.value?.id,
  () => {
    decision.value = '';
    decisionError.value = '';
    decisionNote.value = plainText(specialCase.value?.applied_rule_note ?? null);
  },
  { immediate: true }
);

const isApplied = computed(() => specialCase.value?.case_state_lookup_value_id === 'applied');
/** Applied, rejected and cancelled cases take no further decision. */
const isClosed = computed(() =>
  !!specialCase.value && ['applied', 'rejected', 'cancelled'].includes(specialCase.value.case_state_lookup_value_id)
);

/** Notes are written as rich text on the full form; this page shows them as plain text. */
function plainText(value: string | null): string {
  return (value ?? '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
}

const isSelfApproval = computed(() =>
  !!specialCase.value && isSelfApprovalBlocked(period.value?.performance_framework_id, specialCase.value.employee_id)
);

const appliedSummary = computed(() =>
  specialCase.value
    ? summariseAppliedCases(specialCase.value.employee_id, specialCase.value.performance_period_id)
    : null
);

const linkedAppraisals = computed(() =>
  appraisalsStore.value.filter((appraisal) => appraisal.performance_special_case_id === specialCase.value?.id)
);

const activityEntries = computed(() => getPmsRecordActivityLogs('special_case', specialCase.value?.id));


// The withdrawal reason has no field of its own on the case; it is kept in the activity log.
const withdrawalReason = computed(() => {
  if (specialCase.value?.case_state_lookup_value_id !== 'cancelled') return '';
  const entry = activityEntries.value.find((item) => item.action.startsWith(WITHDRAW_LOG_PREFIX));
  if (!entry) return '';
  const marker = entry.action.indexOf('. Reason: ');
  return marker === -1 ? '' : entry.action.slice(marker + '. Reason: '.length);
});

// Applying "carry forward" with no earlier result leaves the appraisal's carried-forward link empty.
const carryForwardWarning = computed(() => {
  const current = specialCase.value;
  if (!current || isClosed.value || current.treatment_lookup_value_id !== 'carry_forward_previous') return '';
  if (findPreviousAppraisal(current.employee_id, current.performance_period_id)) return '';
  return 'This employee has no earlier appraisal with a result. If you apply this case, the carried-forward link on the appraisal stays empty until one is picked there.';
});

const withdrawOpen = ref(false);
const withdrawReason = ref('');
const withdrawError = ref('');

watch(withdrawReason, () => {
  withdrawError.value = '';
});

const decisionOptions = computed<ApprovalResolutionOption[]>(() => {
  const state = specialCase.value?.case_state_lookup_value_id;
  if (!state) {
    return [];
  }
  const options: ApprovalResolutionOption[] = [];
  if (canMoveCase(state, 'evidence_pending')) options.push({ value: 'evidence_pending', label: 'Hold for Evidence' });
  if (canMoveCase(state, 'applied')) options.push({ value: 'applied', label: 'Apply Treatment' });
  if (canMoveCase(state, 'rejected')) options.push({ value: 'rejected', label: 'Reject' });
  return options;
});

const approvalSteps = computed<ApprovalWorkflowStep[]>(() => {
  const current = specialCase.value;
  if (!current) {
    return [];
  }
  const state = current.case_state_lookup_value_id;
  const decided = state === 'applied' || state === 'rejected' || state === 'cancelled';
  const decider = findEmployee(current.decided_by_employee_id);
  return [
    {
      id: 'register',
      title: 'Case Registered',
      subtitle: findEmployee(current.registered_by_employee_id)?.name || 'HR officer',
      state: 'done'
    },
    {
      id: 'evidence',
      title: 'Evidence Review',
      subtitle: state === 'evidence_pending' ? 'On hold until evidence is supplied' : 'Supporting documents checked',
      state: decided ? (state === 'rejected' ? 'error' : 'done') : 'active'
    },
    {
      id: 'apply',
      title: state === 'cancelled' ? 'Treatment Withdrawn' : state === 'rejected' ? 'Case Rejected' : 'Treatment Applied',
      subtitle: decider ? decider.name : 'Written onto the period appraisal',
      timestamp: decided && current.decided_at ? formatDisplayDate(current.decided_at) : undefined,
      state: state === 'applied' ? 'done' : state === 'rejected' || state === 'cancelled' ? 'error' : 'queued'
    }
  ];
});

const approvalOutcome = computed<ApprovalStatusSummary | null>(() => {
  const current = specialCase.value;
  if (!current || !isClosed.value) {
    return null;
  }
  const state = current.case_state_lookup_value_id;
  const decider = findEmployee(current.decided_by_employee_id);
  const shared = {
    sealMeta: current.decided_at ? formatDisplayDate(current.decided_at) : undefined,
    signatoryName: decider?.name,
    signatoryRole: decider?.title,
    quote: plainText(current.applied_rule_note) || undefined
  };
  if (state === 'applied') {
    return {
      variant: 'approved',
      sectionTitle: 'Case Applied',
      sectionDescription: 'The treatment is written onto the appraisal and the case is read-only.',
      sealHeading: `${current.code} Applied`,
      ...shared
    };
  }
  if (state === 'rejected') {
    return {
      variant: 'rejected',
      sectionTitle: 'Case Rejected',
      sectionDescription: 'This case does not change the appraisal.',
      sealHeading: `${current.code} Rejected`,
      ...shared
    };
  }
  return {
    variant: 'returned',
    sectionTitle: 'Case Withdrawn',
    sectionDescription: 'This case no longer affects the appraisal. It is kept as the record of the decision.',
    sealHeading: `${current.code} Withdrawn`,
    ...shared,
    quote: withdrawalReason.value || shared.quote
  };
});

function submitDecision() {
  decisionError.value = '';
  if (!decision.value) {
    decisionError.value = 'Select a decision.';
    return;
  }
  decideCase(decision.value as SpecialCaseState);
  decision.value = '';
}

function decideCase(state: SpecialCaseState) {
  const current = specialCase.value;
  if (!current) {
    return;
  }
  if (!canMoveCase(current.case_state_lookup_value_id, state)) {
    toast.error('Status Change Not Allowed', `A ${caseStateLabel(current.case_state_lookup_value_id)} case cannot move to ${caseStateLabel(state)}.`);
    return;
  }
  if (state === 'applied' && isSelfApproval.value) {
    toast.error('Self-Approval Blocked', 'You cannot apply a special case registered for yourself.');
    return;
  }
  if (
    state === 'applied'
    && needsPreviousOffice(current.case_type_lookup_value_id, current.treatment_lookup_value_id)
    && (!current.previous_entity_id || current.previous_result_score === null || !current.previous_result_reference)
  ) {
    toast.error('Previous Office Details Missing', 'Edit the case and add the previous office, score and reference before applying it.');
    return;
  }
  current.case_state_lookup_value_id = state;
  current.applied_rule_note = decisionNote.value.trim() || current.applied_rule_note;
  if (state === 'applied' || state === 'rejected') {
    current.decided_by_employee_id = currentEmployeeId.value;
    current.decided_at = todayIso();
  }
  recordPmsActivityChange({
    entityKind: 'special_case',
    recordId: current.id,
    action: `marked case ${caseStateLabel(state)} (${treatmentLabel(current.treatment_lookup_value_id)})`,
    category: 'status'
  });
  const effect = state === 'applied' ? describeAppraisalEffect(current.employee_id, current.performance_period_id) : '';
  toast.success('Special Case Updated', `${current.code} moved to ${caseStateLabel(state)}.${effect ? ` ${effect}` : ''}`);
}

function openWithdraw() {
  const current = specialCase.value;
  if (!current) {
    return;
  }
  if (!canMoveCase(current.case_state_lookup_value_id, 'cancelled')) {
    toast.error('Withdraw Not Allowed', 'Only an applied case can be withdrawn.');
    return;
  }
  withdrawReason.value = '';
  withdrawError.value = '';
  withdrawOpen.value = true;
}

function withdrawCase() {
  const current = specialCase.value;
  if (!current) {
    return;
  }
  if (!canMoveCase(current.case_state_lookup_value_id, 'cancelled')) {
    toast.error('Withdraw Not Allowed', 'Only an applied case can be withdrawn.');
    return;
  }
  const reason = withdrawReason.value.trim().replace(/\s+/g, ' ');
  if (!reason) {
    withdrawError.value = 'Withdrawal reason is required.';
    return;
  }
  current.case_state_lookup_value_id = 'cancelled';
  withdrawOpen.value = false;
  recordPmsActivityChange({
    entityKind: 'special_case',
    recordId: current.id,
    action: `${WITHDRAW_LOG_PREFIX} ${current.code}. Reason: ${reason}`,
    category: 'status'
  });
  const effect = describeAppraisalEffect(current.employee_id, current.performance_period_id);
  toast.warning('Case Withdrawn', `${current.code} is now Cancelled. Register a replacement case if the treatment should change.${effect ? ` ${effect}` : ''}`);
}

function editCase() {
  const current = specialCase.value;
  if (!current) {
    return;
  }
  const lock = getSpecialCaseLockInfo(current.id);
  if (lock.locked) {
    toast.error(`Cannot Edit ${current.code}`, lock.reason);
    return;
  }
  router.push(`${LIST_PATH}/special-cases/${current.id}/edit`);
}

async function deleteCase() {
  const current = specialCase.value;
  if (!current) {
    return;
  }
  const blocker = getSpecialCaseDeleteBlocker(current.id);
  if (blocker) {
    toast.error(`Cannot Delete ${current.code}`, blocker);
    return;
  }
  if (await confirmDelete({ entityType: 'Special Case', entityName: current.code })) {
    const { id, code } = current;
    await router.push(LIST_PATH);
    specialCasesStore.value = specialCasesStore.value.filter((item) => item.id !== id);
    removePmsRecordActivityLogs('special_case', [id]);
    toast.success('Case Deleted', `${code} removed.`);
  }
}

// Edit and Delete stay clickable on locked cases so the click can explain why it is blocked.
const menuItems = computed<DropdownMenuItem[]>(() => [
  { key: 'edit', label: 'Edit', icon: Edit2, onClick: editCase },
  { key: 'delete', label: 'Delete', icon: Trash2, tone: 'danger', onClick: deleteCase }
]);
</script>

<template>
  <div class="detail-page">
    <div class="detail-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template v-if="specialCase" #badge>
          <BaseBadge :color="caseStateColor(specialCase.case_state_lookup_value_id)" size="sm" rounded="pill">
            {{ caseStateLabel(specialCase.case_state_lookup_value_id) }}
          </BaseBadge>
        </template>
      </AppBreadcrumb>
      <div v-if="specialCase" class="top-actions">
        <BaseDropdownMenu :items="menuItems" align="right" minWidth="196px">
          <template #trigger="{ toggle }">
            <BaseButton variant="secondary-gray" size="sm" :iconOnly="true" aria-label="More actions" @click="toggle">
              <MoreVertical :size="16" />
            </BaseButton>
          </template>
        </BaseDropdownMenu>
      </div>
    </div>

    <section v-if="!specialCase" class="detail-card">
      <BaseAlert
        type="subtle"
        status="warning"
        title="Special Case Not Found"
        description="The requested special case could not be found."
      />
    </section>

    <div v-else class="split-layout" :class="{ 'is-rail-collapsed': railCollapsed }">
      <div class="dossier-main">
      <section class="detail-card">
        <div class="hero-title-group">
          <h1 class="hero-title">{{ caseTypeLabel(specialCase.case_type_lookup_value_id) }}</h1>
          <p class="hero-subtitle tabular-nums">
            {{ employee?.name || '—' }}{{ employee?.code ? ` (${employee.code})` : '' }} · {{ period?.name || '—' }}
          </p>
        </div>

        <div class="kv-grid">
          <div class="kv-item">
            <span class="kv-label">Treatment</span>
            <span class="kv-value">{{ treatmentLabel(specialCase.treatment_lookup_value_id) }}</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Condition Dates</span>
            <span class="kv-value tabular-nums">
              {{ formatDisplayDate(specialCase.start_date) }} — {{ specialCase.end_date ? formatDisplayDate(specialCase.end_date) : 'Still Running' }}
            </span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Entity</span>
            <span class="kv-value">{{ entityName(specialCase.entity_id) }}</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Qualifying Service</span>
            <span class="kv-value tabular-nums">
              {{ specialCase.qualifying_service_months !== null ? `${formatOneDecimal(specialCase.qualifying_service_months)} months` : '—' }}
            </span>
            <span v-if="serviceCheck" class="kv-hint">{{ serviceCheck }}</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Absence</span>
            <span class="kv-value tabular-nums">
              {{ specialCase.absence_days !== null ? `${formatOneDecimal(specialCase.absence_days)} days` : '—' }}
            </span>
          </div>
          <div v-if="appliedSummary && appliedSummary.cases.length > 0" class="kv-item">
            <span class="kv-label">Applied Cases This Period</span>
            <span class="kv-value tabular-nums">
              {{ appliedSummary.cases.length }} applied · {{ formatOneDecimal(appliedSummary.totalDeductedDays) }} absence days in total
            </span>
          </div>
          <div v-if="specialCase.leave_request_id" class="kv-item">
            <span class="kv-label">Approved Leave</span>
            <span class="kv-value tabular-nums">{{ findLeaveRequest(specialCase.leave_request_id)?.code || '—' }}</span>
          </div>
          <div v-if="specialCase.employee_movement_id" class="kv-item">
            <span class="kv-label">Staff Movement</span>
            <span class="kv-value tabular-nums">{{ findEmployeeMovement(specialCase.employee_movement_id)?.code || '—' }}</span>
          </div>
          <div v-if="specialCase.previous_entity_id" class="kv-item">
            <span class="kv-label">Previous Office</span>
            <span class="kv-value tabular-nums">
              {{ entityName(specialCase.previous_entity_id) }} ({{ specialCase.previous_result_score !== null ? `${specialCase.previous_result_score.toFixed(2)}%` : '—' }} · {{ specialCase.previous_result_reference || '—' }})
            </span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Registered By</span>
            <span class="kv-value">{{ findEmployee(specialCase.registered_by_employee_id)?.name || '—' }}</span>
          </div>
          <div v-if="specialCase.decided_by_employee_id" class="kv-item">
            <span class="kv-label">Decided By</span>
            <span class="kv-value tabular-nums">
              {{ findEmployee(specialCase.decided_by_employee_id)?.name || '—' }}{{ specialCase.decided_at ? ` · ${formatDisplayDate(specialCase.decided_at)}` : '' }}
            </span>
          </div>
          <div v-if="workflow" class="kv-item">
            <span class="kv-label">Approval Workflow</span>
            <span class="kv-value tabular-nums">{{ workflow.name }} ({{ workflow.code }})</span>
          </div>
          <div v-if="linkedAppraisals.length > 0" class="kv-item">
            <span class="kv-label">Used By Appraisal</span>
            <span class="kv-value kv-links tabular-nums">
              <RouterLink
                v-for="appraisal in linkedAppraisals"
                :key="appraisal.id"
                class="kv-link"
                :to="`/pms/appraisals/${appraisal.id}`"
              >
                {{ appraisal.code }}
              </RouterLink>
            </span>
          </div>
          <div v-if="withdrawalReason" class="kv-item kv-span-all">
            <span class="kv-label">Withdrawal Reason</span>
            <span class="kv-value kv-value--text">{{ withdrawalReason }}</span>
          </div>
          <div v-if="plainText(specialCase.applied_rule_note)" class="kv-item kv-span-all">
            <span class="kv-label">Rule Applied</span>
            <span class="kv-value kv-value--text">{{ plainText(specialCase.applied_rule_note) }}</span>
          </div>
          <div v-if="plainText(specialCase.evidence_note)" class="kv-item kv-span-all">
            <span class="kv-label">Evidence Note</span>
            <span class="kv-value kv-value--text">{{ plainText(specialCase.evidence_note) }}</span>
          </div>
        </div>
      </section>

      <BaseCollapsible
        title="Evidence Files"
        chevron-position="inline"
        :default-open="false"
        radius="md"
      >
        <FormFileUpload
          v-model="specialCase.evidence_attachments"
          :disabled="isClosed"
          accept=".pdf,.jpg,.png"
        />
      </BaseCollapsible>

      <ActivityLogSection :entries="activityEntries" />
      </div>
      <ApprovalWorkflowRail
        v-model:collapsed="railCollapsed"
        v-model:resolution="decision"
        v-model:remark="decisionNote"
        :can-decide="!isClosed"
        decision-title="Case Decision"
        decision-description="Hold the case for evidence, reject it, or apply its treatment to the appraisal."
        :resolution-options="decisionOptions"
        :resolution-error="decisionError"
        :destructive-resolutions="['rejected']"
        :submit-disabled="isSelfApproval && decision === 'applied'"
        submit-disabled-reason="You cannot apply a special case registered for yourself."
        :status-summary="approvalOutcome"
        steps-title="Case Steps"
        steps-subtitle="From registration to the appraisal treatment."
        :steps="approvalSteps"
        @submit="submitDecision"
      >
        <template v-if="carryForwardWarning && decision === 'applied'" #decision-extra>
          <BaseAlert status="warning" title="No Earlier Appraisal to Carry Forward" :description="carryForwardWarning" />
        </template>
        <template v-if="isApplied" #decision-actions>
          <BaseButton variant="secondary-gray" size="md" class="rail-action" @click="openWithdraw">
            <template #icon-left><Ban :size="16" /></template>
            Withdraw Case
          </BaseButton>
        </template>
      </ApprovalWorkflowRail>
    </div>

    <BaseModal
      v-model:show="withdrawOpen"
      size="md"
      :title="`Withdraw ${specialCase?.code ?? 'Case'}`"
      subtitle="The case moves to Cancelled and stops affecting the appraisal. This cannot be undone; register a replacement case if the treatment should change."
    >
      <FormTextarea
        v-model="withdrawReason"
        label="Withdrawal Reason"
        required
        :rows="4"
        :error="withdrawError"
      />
      <template #footer>
        <div class="modal-footer-bar">
          <BaseButton variant="secondary-gray" size="sm" @click="withdrawOpen = false">Cancel</BaseButton>
          <BaseButton variant="destructive" size="sm" @click="withdrawCase">Withdraw Case</BaseButton>
        </div>
      </template>
    </BaseModal>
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

.modal-footer-bar {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  width: 100%;
}

.kv-hint {
  color: var(--alias-color-text-tertiary);
  font-size: var(--qmt-font-size-xs);
  line-height: 16px;
}

.kv-value--text {
  font-weight: 400;
}

.kv-links {
  display: flex;
  flex-wrap: wrap;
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
  .kv-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 560px) {
  .kv-grid {
    grid-template-columns: 1fr;
  }
}
</style>
