<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { MoreVertical, RotateCcw, RefreshCw, Trash2 } from 'lucide-vue-next';
import ActivityLogSection from '../../components/common/ui/ActivityLogSection.vue';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseButton from '../../components/common/ui/BaseButton.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import BaseModal from '../../components/common/overlays/BaseModal.vue';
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
  annualSummariesStore,
  computeAnnualScore,
  getChildAppraisals,
  applyAppealRevision,
  getAppealRevisionBlocker,
  signatureStatus,
  annualMethodLabel
} from './annualSummaryData';
import { getFinalScore } from './appraisalData';
import {
  findEmployee,
  findPeriod,
  currentEmployeeId,
  resolveRatingLevel,
  findLegacyBatch,
  isSelfApprovalBlocked,
  findRatingLevel,
  entityName
} from './evaluationSharedData';
import {
  getPmsRecordActivityLogs,
  recordPmsActivityChange,
  removePmsRecordActivityLogs
} from './pmsActivityLogData';
import { getAnnualSummaryLockInfo, getAnnualSummaryDeleteBlocker } from './pmsReferenceGuards';

const LIST_PATH = '/pms/annual-summaries';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();
const { confirmDelete } = useConfirmDelete();

const summary = computed(() =>
  annualSummariesStore.value.find((item) => item.id === Number(route.params.id)) ?? null
);
const period = computed(() => findPeriod(summary.value?.performance_period_id));
const employee = computed(() => findEmployee(summary.value?.employee_id));
const legacyBatch = computed(() => findLegacyBatch(summary.value?.legacy_import_batch_id));
const lockInfo = computed(() =>
  summary.value ? getAnnualSummaryLockInfo(summary.value.id) : { locked: false, reason: '' }
);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Annual Summaries', to: LIST_PATH },
  { label: summary.value?.code || 'Annual Summary' }
]);

const periodAppraisals = computed(() => (summary.value ? getChildAppraisals(summary.value) : []));
const liveResult = computed(() =>
  summary.value ? computeAnnualScore(summary.value) : { score: null, method: 'average_of_periods' as const }
);
// The stored score no longer matches the appraisals of the year (one was rated, calibrated or removed).
const isOutOfDate = computed(() =>
  !!summary.value && !summary.value.legacy_import_batch_id && liveResult.value.score !== summary.value.annual_score
);

const activityEntries = computed(() => getPmsRecordActivityLogs('annual_summary', summary.value?.id));

// ─── Signatures (approval rail) ──────────────────────────────────────────────
const railCollapsed = ref(false);
const decision = ref('');
const remark = ref('');
const decisionError = ref('');

const signOptions = computed(() => {
  const current = summary.value;
  if (!current) return [];
  return [
    ...(!current.approver_signed_at ? [{ value: 'approver', label: 'Sign as Approver' }] : []),
    ...(!current.employee_signed_at ? [{ value: 'employee', label: 'Sign as Employee' }] : [])
  ];
});
const canSign = computed(() => !!summary.value && !lockInfo.value.locked && signOptions.value.length > 0);

const signBlocker = computed(() => {
  const current = summary.value;
  if (!current) return '';
  if (current.annual_score === null) {
    return 'There is no annual score to sign yet. Appraisals of the year must be scored first.';
  }
  if (isOutOfDate.value) {
    return 'The appraisals of the year changed. Recompute the annual score before signing.';
  }
  if (decision.value === 'approver' && isSelfApprovalBlocked(period.value?.performance_framework_id, current.employee_id)) {
    return 'You cannot approve your own annual summary.';
  }
  return '';
});

function submitSignature() {
  const current = summary.value;
  if (!current || !canSign.value) return;
  decisionError.value = '';
  if (!decision.value) {
    decisionError.value = 'Select who is signing.';
    return;
  }
  if (signBlocker.value) {
    toast.error('Cannot Sign Yet', signBlocker.value);
    return;
  }
  const note = remark.value.trim() || null;
  if (decision.value === 'approver') {
    current.approver_comment = note;
    current.approver_employee_id = currentEmployeeId.value;
    current.approver_signed_at = todayIso();
  } else {
    current.employee_comment = note;
    current.employee_signed_at = todayIso();
  }
  if (current.approver_signed_at && current.employee_signed_at) {
    current.signatures_invalidated_by_appeal_note = null;
  }
  recordPmsActivityChange({
    entityKind: 'annual_summary',
    recordId: current.id,
    action: `${decision.value === 'approver' ? 'approver' : 'employee'} signed annual summary ${current.code}`,
    category: 'status'
  });
  toast.success(decision.value === 'approver' ? 'Approver Signed' : 'Employee Signed', `${current.code} signature recorded.`);
  decision.value = '';
  remark.value = '';
}

const approvalSteps = computed<ApprovalWorkflowStep[]>(() => {
  const current = summary.value;
  if (!current) return [];
  const approver = findEmployee(current.approver_employee_id);
  return [
    {
      id: 'score',
      title: 'Annual Score Computed',
      subtitle: annualMethodLabel(liveResult.value.method),
      state: current.annual_score !== null ? 'done' : 'active'
    },
    {
      id: 'approver',
      title: 'Approver Signature',
      subtitle: approver?.name || 'Approver not assigned',
      timestamp: current.approver_signed_at ? formatDisplayDate(current.approver_signed_at) : undefined,
      remarks: current.approver_comment || undefined,
      state: current.approver_signed_at ? 'done' : current.annual_score !== null ? 'active' : 'queued'
    },
    {
      id: 'employee',
      title: 'Employee Signature',
      subtitle: employee.value?.name || 'Employee',
      timestamp: current.employee_signed_at ? formatDisplayDate(current.employee_signed_at) : undefined,
      remarks: current.employee_comment || undefined,
      state: current.employee_signed_at ? 'done' : current.annual_score !== null ? 'active' : 'queued'
    }
  ];
});

const approvalOutcome = computed<ApprovalStatusSummary | null>(() => {
  const current = summary.value;
  if (!current || canSign.value) return null;
  if (current.approver_signed_at && current.employee_signed_at) {
    const approver = findEmployee(current.approver_employee_id);
    return {
      variant: 'approved',
      sectionTitle: 'Signed by Both Parties',
      sectionDescription: 'This annual result is filed in the employee record.',
      sealHeading: `${current.code} Signed`,
      sealMeta: formatDisplayDate(current.employee_signed_at),
      signatoryName: approver?.name,
      signatoryRole: approver?.title,
      quote: current.approver_comment || undefined
    };
  }
  return {
    variant: 'waiting',
    sectionTitle: 'Read-Only Record',
    sectionDescription: lockInfo.value.reason
  };
});

// ─── Recompute ───────────────────────────────────────────────────────────────
function recompute() {
  const current = summary.value;
  if (!current) return;
  if (lockInfo.value.locked) {
    toast.error(`Cannot Recompute ${current.code}`, lockInfo.value.reason);
    return;
  }
  if (!isOutOfDate.value) {
    toast.info('Already Up to Date', 'The annual score matches the appraisals of the year.');
    return;
  }
  const hadSignature = !!(current.approver_signed_at || current.employee_signed_at);
  current.annual_score = liveResult.value.score;
  current.rating_level_id = resolveRatingLevel(current.annual_score, period.value?.performance_framework_id)?.id ?? null;
  current.approver_signed_at = null;
  current.employee_signed_at = null;
  recordPmsActivityChange({
    entityKind: 'annual_summary',
    recordId: current.id,
    action: `recomputed the annual score of ${current.code} to ${current.annual_score !== null ? `${current.annual_score.toFixed(2)}%` : 'no score'}`,
    category: 'edit'
  });
  toast.success('Annual Score Recomputed', hadSignature ? 'The earlier signature was cleared; the summary must be signed again.' : `${current.code} is up to date.`);
}

// ─── Appeal revision ─────────────────────────────────────────────────────────
const appealOpen = ref(false);
const appealForm = reactive({ appraisal_id: '', revised_score: '' });
const appealErrors = reactive<Record<string, string>>({});

const appealAppraisalOptions = computed(() =>
  periodAppraisals.value
    .filter((item) => item.appraisal !== null)
    .map((item) => ({
      value: String(item.appraisal!.id),
      label: `${item.appraisal!.code} · ${item.periodName}`
    }))
);
const appealAppraisal = computed(() =>
  periodAppraisals.value.find((item) => String(item.appraisal?.id) === appealForm.appraisal_id)?.appraisal ?? null
);
// Appraisal scores are percentages of the framework maximum.
const scoreMax = computed(() => 100);

function openAppeal() {
  const current = summary.value;
  if (!current) return;
  if (current.legacy_import_batch_id) {
    toast.error(`Cannot Revise ${current.code}`, lockInfo.value.reason);
    return;
  }
  if (appealAppraisalOptions.value.length === 0) {
    toast.error('No Appraisal to Revise', 'No appraisal exists in the periods of this year.');
    return;
  }
  appealForm.appraisal_id = appealAppraisalOptions.value.length === 1 ? appealAppraisalOptions.value[0].value : '';
  appealForm.revised_score = '';
  Object.keys(appealErrors).forEach((key) => delete appealErrors[key]);
  appealOpen.value = true;
}

function submitAppeal() {
  const current = summary.value;
  if (!current) return;
  Object.keys(appealErrors).forEach((key) => delete appealErrors[key]);
  const appraisal = appealAppraisal.value;
  if (!appraisal) {
    appealErrors.appraisal = 'Select the appraisal that was appealed.';
  } else {
    const blocker = getAppealRevisionBlocker(current, appraisal);
    if (blocker) appealErrors.appraisal = blocker;
  }
  const raw = String(appealForm.revised_score).trim();
  const revised = Number(raw);
  if (raw === '') {
    appealErrors.score = 'Revised score is required.';
  } else if (!Number.isFinite(revised) || revised < 0 || revised > scoreMax.value) {
    appealErrors.score = `Enter a score between 0 and ${scoreMax.value}.`;
  }
  if (Object.keys(appealErrors).length > 0 || !appraisal) return;
  const changed = applyAppealRevision(current, appraisal, revised);
  recordPmsActivityChange({
    entityKind: 'annual_summary',
    recordId: current.id,
    action: `upheld appeal revised ${appraisal.code} to ${revised.toFixed(2)}%; annual score ${changed ? `is now ${current.annual_score?.toFixed(2) ?? '—'}% and both signatures were cleared` : 'did not change'}`,
    category: 'status'
  });
  appealOpen.value = false;
  if (changed) {
    toast.warning('Annual Score Recomputed', 'Both signatures were cleared; the summary must be signed again.');
  } else {
    toast.success('Appraisal Revised', 'The annual score did not change, so the signatures stay.');
  }
}

// ─── Menu ────────────────────────────────────────────────────────────────────
async function deleteSummary() {
  const current = summary.value;
  if (!current) return;
  const blocker = getAnnualSummaryDeleteBlocker(current.id);
  if (blocker) {
    toast.error(`Cannot Delete ${current.code}`, blocker);
    return;
  }
  if (await confirmDelete({ entityType: 'Annual Summary', entityName: current.code })) {
    const code = current.code;
    annualSummariesStore.value = annualSummariesStore.value.filter((item) => item.id !== current.id);
    removePmsRecordActivityLogs('annual_summary', [current.id]);
    toast.success('Annual Summary Deleted', `${code} removed.`);
    router.push(LIST_PATH);
  }
}

const menuItems = computed<DropdownMenuItem[]>(() => [
  { key: 'recompute', label: 'Recompute Score', icon: RefreshCw, onClick: recompute },
  { key: 'appeal', label: 'Apply Appeal Revision', icon: RotateCcw, onClick: openAppeal },
  { key: 'delete', label: 'Delete', icon: Trash2, tone: 'danger', onClick: deleteSummary }
]);
</script>

<template>
  <div class="detail-page">
    <div class="detail-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template v-if="summary" #badge>
          <BaseBadge :color="signatureStatus(summary).color" size="sm" rounded="pill">
            {{ signatureStatus(summary).label }}
          </BaseBadge>
        </template>
      </AppBreadcrumb>
      <div v-if="summary" class="top-actions">
        <BaseDropdownMenu :items="menuItems" align="right" minWidth="216px">
          <template #trigger="{ toggle }">
            <BaseButton variant="secondary-gray" size="sm" :iconOnly="true" aria-label="More actions" @click="toggle">
              <MoreVertical :size="16" />
            </BaseButton>
          </template>
        </BaseDropdownMenu>
      </div>
    </div>

    <section v-if="!summary" class="detail-card">
      <BaseAlert
        type="subtle"
        status="warning"
        title="Annual Summary Not Found"
        description="The requested annual summary could not be found."
      />
    </section>

    <div v-else class="split-layout" :class="{ 'is-rail-collapsed': railCollapsed }">
      <div class="dossier-main">
        <BaseAlert
          v-if="legacyBatch"
          type="subtle"
          status="info"
          title="Imported Record"
          :description="`Imported from spreadsheet batch ${legacyBatch.code}. It is read-only.`"
        >
          <template #button>
            <BaseButton variant="secondary-gray" size="sm" @click="router.push('/pms/legacy-import')">Open Batch</BaseButton>
          </template>
        </BaseAlert>
        <BaseAlert
          v-if="summary.signatures_invalidated_by_appeal_note"
          type="subtle"
          status="warning"
          title="Signatures Cleared After an Appeal"
          :description="summary.signatures_invalidated_by_appeal_note"
        />
        <BaseAlert
          v-if="isOutOfDate"
          type="subtle"
          status="warning"
          title="Annual Score Is Out of Date"
          :description="`The appraisals of the year now give ${liveResult.score !== null ? `${liveResult.score.toFixed(2)}%` : 'no score'}, but ${summary.annual_score !== null ? `${summary.annual_score.toFixed(2)}%` : 'no score'} is stored.`"
        >
          <template #button>
            <BaseButton variant="secondary-gray" size="sm" @click="recompute">Recompute</BaseButton>
          </template>
        </BaseAlert>

        <section class="detail-card">
          <div class="hero-title-group">
            <h1 class="hero-title">{{ employee?.name || 'Employee' }}</h1>
            <p class="hero-subtitle">{{ period?.name || '—' }} · {{ annualMethodLabel(liveResult.method) }}</p>
          </div>
          <div class="kv-grid">
            <div class="kv-item">
              <span class="kv-label">Annual Score</span>
              <span class="kv-value kv-strong tabular-nums">
                {{ summary.annual_score !== null ? `${summary.annual_score.toFixed(2)}%` : 'Not Scored' }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Rating Level</span>
              <span class="kv-value kv-strong">
                {{ summary.rating_level_id ? findRatingLevel(summary.rating_level_id)?.name || '—' : 'Not Assigned' }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Approver</span>
              <span class="kv-value">{{ findEmployee(summary.approver_employee_id)?.name || '—' }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Entity</span>
              <span class="kv-value">{{ entityName(summary.entity_id) }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Annual Period</span>
              <span class="kv-value tabular-nums">{{ period ? `${period.name} (${period.code})` : '—' }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Employee</span>
              <span class="kv-value tabular-nums">{{ employee ? `${employee.name} (${employee.code})` : '—' }}</span>
            </div>
          </div>
        </section>

        <section class="detail-card">
          <div class="section-head">
            <h2 class="section-title">Appraisals of the Year</h2>
            <p class="section-subtitle">The annual score is computed from these period results.</p>
          </div>
          <div class="table-wrap">
            <table class="erp-table">
              <thead>
                <tr>
                  <th>Period</th>
                  <th>Appraisal</th>
                  <th>Months in Service</th>
                  <th>Score</th>
                  <th>Rating Level</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="periodAppraisals.length === 0">
                  <td colspan="5" class="td-empty">This annual period has no periods inside it.</td>
                </tr>
                <tr v-for="item in periodAppraisals" :key="item.periodCode">
                  <td>
                    <div class="cell-stack">
                      <span class="cell-primary">{{ item.periodName }}</span>
                      <span class="cell-sub tabular-nums">{{ item.periodCode }}</span>
                    </div>
                  </td>
                  <td class="tabular-nums">
                    <RouterLink v-if="item.appraisal" class="cell-link" :to="`/pms/appraisals/${item.appraisal.id}`">
                      {{ item.appraisal.code }}
                    </RouterLink>
                    <span v-else class="cell-sub">No appraisal</span>
                  </td>
                  <td class="tabular-nums">
                    {{ item.appraisal?.months_in_service != null ? item.appraisal.months_in_service.toFixed(1) : '—' }}
                  </td>
                  <td class="tabular-nums">
                    <span class="cell-primary">
                      {{ item.appraisal && getFinalScore(item.appraisal) !== null ? `${getFinalScore(item.appraisal)?.toFixed(2)}%` : '—' }}
                    </span>
                  </td>
                  <td>
                    {{ item.appraisal?.rating_level_id ? findRatingLevel(item.appraisal.rating_level_id)?.name || '—' : '—' }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <ActivityLogSection :entries="activityEntries" />
      </div>

      <ApprovalWorkflowRail
        v-model:collapsed="railCollapsed"
        v-model:resolution="decision"
        v-model:remark="remark"
        :can-decide="canSign"
        decision-title="Signature"
        decision-description="The approver and the employee each sign the annual result. A remark is optional."
        :resolution-options="signOptions"
        resolution-placeholder="Select Signer"
        :resolution-error="decisionError"
        :submit-disabled="!!signBlocker"
        :submit-disabled-reason="signBlocker"
        :status-summary="approvalOutcome"
        steps-title="Signing Steps"
        steps-subtitle="From the computed score to both signatures."
        :steps="approvalSteps"
        @submit="submitSignature"
      />
    </div>

    <BaseModal
      v-model:show="appealOpen"
      size="md"
      title="Apply Appeal Revision"
      subtitle="Record the revised score of an appraisal whose appeal was upheld."
    >
      <div class="modal-stack">
        <FormSelect
          v-model="appealForm.appraisal_id"
          label="Appealed Appraisal"
          placeholder="Select Appraisal"
          required
          :options="appealAppraisalOptions"
          :error="appealErrors.appraisal"
        />
        <FormInput
          v-model="appealForm.revised_score"
          type="number"
          label="Revised Score (%)"
          required
          :hint="appealAppraisal && appealAppraisal.total_score !== null ? `Current score: ${appealAppraisal.total_score.toFixed(2)}%` : ''"
          :error="appealErrors.score"
        />
      </div>
      <template #footer>
        <BaseButton variant="secondary-gray" size="sm" @click="appealOpen = false">Cancel</BaseButton>
        <BaseButton variant="primary" size="sm" @click="submitAppeal">Apply</BaseButton>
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

.kv-strong {
  font-size: var(--qmt-font-size-lg);
  font-weight: 600;
}

.table-wrap {
  overflow-x: auto;
  border: 1px solid var(--alias-color-border-subtle);
  border-radius: var(--alias-radius-xl);
}

.cell-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.cell-primary {
  color: var(--alias-color-text-secondary);
  font-weight: 500;
}

.cell-sub,
.td-empty {
  color: var(--alias-color-text-tertiary);
  font-size: var(--qmt-font-size-sm);
}

.td-empty {
  padding: 24px;
  text-align: left;
}

.cell-link {
  color: var(--alias-color-text-brand-primary);
  font-weight: 500;
  text-decoration: none;
}

.cell-link:hover {
  text-decoration: underline;
}

.modal-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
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
