<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  Play,
  Layers,
  Users,
  Sliders,
  Download,
  Printer,
  FileDown,
  ShieldCheck,
  MoreVertical,
  ExternalLink,
  Edit2,
  Trash2
} from 'lucide-vue-next';
import ActivityLogSection from '../../components/common/ui/ActivityLogSection.vue';
import AppBreadcrumb from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import ApprovalWorkflowRail, { type ApprovalWorkflowStep, type ApprovalResolutionOption, type ApprovalStatusSummary } from '../../components/common/workflow/ApprovalWorkflowRail.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import BaseTabs from '../../components/common/navigation/BaseTabs.vue';
import BaseTooltip from '../../components/common/ui/BaseTooltip.vue';
import FormFileUpload from '../../components/common/forms/FormFileUpload.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import { useToast } from '../../composables/useToast';
import { formatDisplayDate, todayIso } from '../../utils/dateFormat';
import {
  calibrationsStore,
  getCalibrationPolicy,
  getCalibrationLines,
  getCalibrationAppraisals,
  refreshCalibration,
  removeCalibration,
  freezeDistribution,
  calibrationStateLabel,
  calibrateAppraisal,
  calibrationUnitLabel,
  guideLimit,
  calibrationStateColor,
  distributionPolicyColor,
  distributionPolicyLabel,
  isLineWithinGuide
} from './appraisalCalibrationData';
import { getFinalScore, type Appraisal } from './appraisalData';
import {
  findRatingLevel,
  findCommittee,
  findEmployee,
  currentEmployeeId,
  entityName,
  findPeriod
} from './evaluationSharedData';
import { getPmsRecordActivityLogs, recordPmsActivityChange, removePmsRecordActivityLogs } from './pmsActivityLogData';
import { getCalibrationDeleteBlocker, getCalibrationLockInfo } from './pmsReferenceGuards';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import {
  triggerDossierDownload,
  triggerDossierPrint,
  triggerDossierCsvExport,
  type DossierExportSpec
} from './pmsDossierExport';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();
const { confirmDelete } = useConfirmDelete();
const calibrationId = computed(() => Number(route.params.id));
const calibration = computed(() =>
calibrationsStore.value.find((calibration2) => calibration2.id === calibrationId.value) ?? null
);
const activeTab = ref('spread');
const railCollapsed = ref(false);

const isReleased = computed(() =>
  calibration.value?.calibration_state_lookup_value_id === 'approved' || !!calibration.value?.released_at
);

const policy = computed(() => calibration.value ? getCalibrationPolicy(calibration.value) : 'justify');
const lines = computed(() => calibration.value ? getCalibrationLines(calibration.value.id) : []);
const appraisals = computed(() => calibration.value ? getCalibrationAppraisals(calibration.value) : []);
const calibratedTotal = computed(() =>
lines.value.reduce((sum, line) => sum + (line.calibrated_count ?? line.employee_count), 0)
);
const hasCountMismatch = computed(() =>
calibration.value && lines.value.length > 0 ? calibratedTotal.value !== calibration.value.headcount : false
);


const tabs = computed(() => [
  { id: 'spread', label: 'Band Spread', icon: Layers, count: lines.value.length },
  { id: 'appraisals', label: 'Unit Appraisals', icon: Users, count: appraisals.value.length },
  { id: 'overview', label: 'Overview', icon: Sliders }
]);

const breadcrumbs = computed(() => [
  { label: 'Calibration', to: '/pms/calibrations' },
  { label: calibration.value ? calibration.value.code : 'Calibration' }
]);

const activityEntries = computed(() =>
  getPmsRecordActivityLogs('appraisal_calibration', calibration.value?.id)
);

function updateCalibratedCount(lineId: number, count: string|number|null) {
  if (!calibration.value || isReleased.value) {
    return;
  }
  const line = lines.value.find((line) => line.id === lineId);
  if (!line) {
    return;
  }
  const calibratedCount = Math.max(0, Math.floor(Number(count) || 0));
  line.calibrated_count = calibratedCount;
  refreshCalibration(calibration.value);
}

const decision = ref('');
const decisionRemark = ref('');
const decisionError = ref('');

const hasJustification = computed(() =>
  !!calibration.value?.justification?.replace(/<[^>]*>/g, '').trim()
);

const blockingReason = computed(() => {
  if (!calibration.value) {
    return '';
  }
  if (hasCountMismatch.value) {
    return `Calibrated counts total ${calibratedTotal.value}; they must equal the headcount (${calibration.value.headcount}).`;
  }
  if (!calibration.value.is_within_guide) {
    if (policy.value === 'enforce') {
      return 'This framework enforces the guide: approval is blocked while any level holds more people than its guide share allows.';
    }
    if (policy.value === 'justify' && !hasJustification.value) {
      return 'A written justification is required while the spread is outside the guide.';
    }
  }
  return '';
});

const decisionOptions = computed<ApprovalResolutionOption[]>(() => {
  if (!calibration.value || isReleased.value || calibration.value.calibration_state_lookup_value_id === 'draft') {
    return [];
  }
  const result = [];
  if (!calibration.value.is_within_guide && policy.value === 'justify') {
    result.push({ value: 'justify', label: 'Record Justification' });
  }
  result.push({ value: 'approve', label: 'Approve and Release' });
  return result;
});

const approvalSteps = computed<ApprovalWorkflowStep[]>(() => {
  const current = calibration.value;
  if (!current) {
    return [];
  }
  const calibrationStateLookupValueId = current.calibration_state_lookup_value_id;
  return [
    {
      id: 'session',
      title: 'Calibration Panel Sitting',
      subtitle: current.committee_id ? findCommittee(current.committee_id)?.name : 'Unit / executive panel',
      timestamp: current.held_at ? formatDisplayDate(current.held_at) : undefined,
      state: calibrationStateLookupValueId === 'draft' ? 'active' : 'done'
    },
    {
      id: 'guide',
      title: 'Guide Review',
      subtitle: current.is_within_guide ? 'All bands within guide ceiling' : 'Outside guide ceiling',
      state: current.is_within_guide
        || calibrationStateLookupValueId === 'justified'
        || calibrationStateLookupValueId === 'approved' ? 'done' : 'active'
    },
    {
      id: 'release',
      title: 'Release',
      subtitle: findEmployee(current.released_by_employee_id)?.name || 'Releasing authority',
      timestamp: current.released_at ? formatDisplayDate(current.released_at) : undefined,
      state: calibrationStateLookupValueId === 'approved' ? 'done' : 'queued'
    }
  ];
});

const approvalOutcome = computed<ApprovalStatusSummary | null>(() => {
  const current = calibration.value;
  if (!current || !isReleased.value) {
    return null;
  }
  const employee = findEmployee(current.approved_by_employee_id);
  return {
    variant: 'approved',
    sectionTitle: 'Calibration Released',
    sectionDescription: 'Distribution snapshot frozen and released to HR and employees.',
    sealHeading: `${current.code} Released`,
    sealMeta: current.released_at ? formatDisplayDate(current.released_at) : undefined,
    signatoryName: employee?.name || '—',
    signatoryRole: employee?.title || 'Approving Authority'
  };
});

function submitDecision() {
  if (!calibration.value || isReleased.value) {
    return;
  }
  decisionError.value = '';
  if (!decision.value) {
    decisionError.value = 'Select a calibration decision.';
    return;
  }
  if (blockingReason.value) {
    toast.error('Cannot Proceed', blockingReason.value);
    return;
  }
  const today = todayIso();
  if (decision.value === 'justify') {
    calibration.value.calibration_state_lookup_value_id = 'justified';
  } else if (decision.value === 'approve') {
    calibration.value.calibration_state_lookup_value_id = 'approved';
    calibration.value.approved_by_employee_id = currentEmployeeId.value;
    calibration.value.released_by_employee_id = currentEmployeeId.value;
    calibration.value.released_at = today;
    freezeDistribution(calibration.value);
  }
  recordPmsActivityChange({
    entityKind: 'appraisal_calibration',
    recordId: calibration.value.id,
    action: `${calibrationStateLabel(calibration.value.calibration_state_lookup_value_id).toLowerCase()} calibration ${calibration.value.code}`,
    category: 'status'
  });
  decision.value = '';
  decisionRemark.value = '';
  toast.success('Calibration Updated', `${calibration.value.code} moved to ${calibrationStateLabel(calibration.value.calibration_state_lookup_value_id)}.`);
}

const scoreModalOpen = ref(false);
const activeAppraisal = ref<Appraisal | null>(null);
const scoreErrors = reactive<Record<string, string>>({});
const scoreForm = reactive({ calibrated_score: '', calibration_note: '' });

function openScoreModal(appraisal: Appraisal) {
  if (isReleased.value && calibration.value) {
    toast.error('Scores Are Frozen', getCalibrationLockInfo(calibration.value.id).reason);
    return;
  }
  if (!isReleased.value) {
    activeAppraisal.value = appraisal;
    scoreForm.calibrated_score =
      appraisal.calibrated_score !== null
        ? String(appraisal.calibrated_score)
        : appraisal.total_score !== null
        ? String(appraisal.total_score)
        : '';
    scoreForm.calibration_note = appraisal.calibration_note || '';
    Object.keys(scoreErrors).forEach((key) => delete scoreErrors[key]);
    scoreModalOpen.value = true;
  }
}

function saveCalibratedScore() {
  if (!calibration.value || !activeAppraisal.value || isReleased.value) {
    return;
  }
  Object.keys(scoreErrors).forEach((key) => delete scoreErrors[key]);
  const calibratedScore = Number(scoreForm.calibrated_score);
  if (!Number.isFinite(calibratedScore) || calibratedScore < 0 || calibratedScore > 100) {
    scoreErrors.score = 'Enter a calibrated score between 0 and 100.';
  }
  if (!scoreForm.calibration_note.trim()) {
    scoreErrors.note = 'Calibration note is required.';
  }
  if (!(Object.keys(scoreErrors).length > 0)) {
    calibrateAppraisal(activeAppraisal.value, calibration.value, calibratedScore, scoreForm.calibration_note);
    recordPmsActivityChange({
      entityKind: 'appraisal_calibration',
      recordId: calibration.value.id,
      action: `calibrated ${activeAppraisal.value.code} to ${calibratedScore.toFixed(2)}% (preserving original total ${activeAppraisal.value.total_score?.toFixed(2) ?? '—'}%)`,
      category: 'line'
    });
    scoreModalOpen.value = false;
    toast.success('Calibrated Score Applied', `${activeAppraisal.value.code} calibrated to ${calibratedScore.toFixed(2)}%.`);
  }
}

function dossierPayload(): DossierExportSpec {
  const current = calibration.value;
  return {
    title: current ? `${calibrationUnitLabel(current)} Calibration` : 'Calibration',
    code: current?.code || 'CAL',
    statusLabel: current ? calibrationStateLabel(current.calibration_state_lookup_value_id) : '',
    metadata: [
      { label: 'Entity', value: entityName(current?.entity_id) },
      {
        label: 'Period',
        value: findPeriod(current?.performance_period_id)?.name || '—'
      },
      { label: 'Headcount', value: String(current?.headcount ?? 0) },
      { label: 'Within Guide', value: current?.is_within_guide ? 'Yes' : 'No' }
    ],
    tableTitle: 'Band Spread',
    columns: ['Band', 'Guide %', 'Ceiling', 'Before', 'Calibrated', 'Actual %'],
    rows: lines.value.map((line) => {
      return [
        findRatingLevel(line.rating_level_id)?.name || '—', line.guide_percent !== null ? `${line.guide_percent.toFixed(2)}%` : 'No guide', guideLimit(current?.headcount ?? 0, line.guide_percent) !== null ? String(guideLimit(current?.headcount ?? 0, line.guide_percent)) : '—', String(line.employee_count), String(line.calibrated_count ?? line.employee_count),
        `${line.actual_percent.toFixed(2)}%`
      ];
    })
  };
}

const headerActions = computed<DropdownMenuItem[]>(() => [
  { key: 'download', label: 'Download', icon: Download, onClick: () => triggerDossierDownload(dossierPayload()) },
  { key: 'print', label: 'Print', icon: Printer, onClick: () => triggerDossierPrint(dossierPayload()) },
  { key: 'export', label: 'Export', icon: FileDown, onClick: () => triggerDossierCsvExport(dossierPayload()) },
  {
    key: 'integrity',
    label: 'Integrity Checks',
    icon: ShieldCheck,
    onClick: () => router.push('/pms/integrity-checks')
  },
  ...(calibration.value?.calibration_state_lookup_value_id === 'draft'
    ? [{ key: 'start', label: 'Start Session', icon: Play, tone: 'success' as const, onClick: startSession }]
    : []),
  { key: 'delete', label: 'Delete', icon: Trash2, tone: 'danger' as const, onClick: deleteCalibration }
]);

async function deleteCalibration() {
  const current = calibration.value;
  if (!current) return;
  const blocker = getCalibrationDeleteBlocker(current.id);
  if (blocker) {
    toast.error(`Cannot Delete ${current.code}`, blocker);
    return;
  }
  if (await confirmDelete({ entityType: 'Calibration Session', entityName: current.code })) {
    const code = current.code;
    removeCalibration(current.id);
    removePmsRecordActivityLogs('appraisal_calibration', [current.id]);
    toast.success('Session Deleted', `${code} removed.`);
    router.push('/pms/calibrations');
  }
}

function startSession() {
  const current = calibration.value;
  if (!current) return;
  current.calibration_state_lookup_value_id = 'in_session';
  recordPmsActivityChange({
    entityKind: 'appraisal_calibration',
    recordId: current.id,
    action: `started calibration session ${current.code}`,
    category: 'status'
  });
  toast.success('Session Started', `${current.code} updated.`);
}
</script>

<template>
  <div v-if="calibration" class="detail-page">
    <div class="top-bar-row">
      <AppBreadcrumb :items="breadcrumbs" :noMargin="true">
        <template #badge>
          <BaseBadge
            :color="calibrationStateColor(calibration.calibration_state_lookup_value_id)"
            size="sm"
          >
            {{ calibrationStateLabel(calibration.calibration_state_lookup_value_id) }}
          </BaseBadge>
        </template>
      </AppBreadcrumb>
      <div class="top-bar-actions">
        <BaseDropdownMenu :items="headerActions" align="right">
          <template #trigger="{ toggle }">
            <AppButton variant="secondary-gray" size="sm" :iconOnly="true" aria-label="More actions" @click="toggle">
              <MoreVertical :size="18" />
            </AppButton>
          </template>
        </BaseDropdownMenu>
      </div>
    </div>
    <div class="split-layout" :class="{ 'is-rail-collapsed': railCollapsed }">
      <div class="dossier-main">
        <div class="detail-card">
          <div class="hero-head">
            <div>
              <h1 class="hero-title">{{ calibrationUnitLabel(calibration) }}</h1>
              <p class="hero-sub">
                <span class="tabular-nums">{{ calibration.code }}</span>
                · {{ findPeriod(calibration.performance_period_id)?.name || 'Period' }}
              </p>
            </div>
            <div class="hero-badges">
              <BaseBadge :color="distributionPolicyColor(policy)" size="sm">
                {{ distributionPolicyLabel(policy) }}
              </BaseBadge>
              <BaseTooltip
                v-if="isReleased"
                text="Released calibrations freeze the distribution and lock all band counts."
              >
                <BaseBadge color="blue" size="sm">Frozen Snapshot</BaseBadge>
              </BaseTooltip>
            </div>
          </div>
          <div class="summary-grid">
            <div class="kv-item">
              <span class="kv-label">Headcount</span>
              <span class="kv-value kv-strong tabular-nums">{{ calibration.headcount }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Calibrated Total</span>
              <span class="kv-value kv-strong tabular-nums">{{ lines.length > 0 ? calibratedTotal : '—' }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Guide Check</span>
              <span class="kv-value kv-strong">{{ calibration.is_within_guide ? 'Within Guide' : 'Outside Guide' }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Guide Rule</span>
              <span class="kv-value">{{ distributionPolicyLabel(policy) }}</span>
            </div>
          </div>
          <BaseTabs v-model="activeTab" :tabs="tabs" type="rounded" size="sm" />
        </div>
        <div v-if="activeTab === 'spread'" class="detail-card">
          <div class="section-head">
            <div>
              <h2 class="section-title">Band Spread</h2>
              <p class="section-desc">
                A band is within guide when its count stays inside its share of the headcount.
              </p>
            </div>
          </div>
          <BaseAlert
            v-if="hasCountMismatch"
            status="error"
            title="Headcount Mismatch"
            :description="`Calibrated counts total ${calibratedTotal}, which differs from the headcount of ${calibration.headcount}.`"
          />
          <template v-else-if="calibration.is_within_guide"></template>
          <BaseAlert
            v-else
            :status="policy === 'enforce' ? 'error' : 'warning'"
            :title="policy === 'enforce' ? 'Guide Ceiling Breached' : policy === 'justify' ? 'Justification Required' : 'Outside Guide'"
            description="One or more bands exceed their share of the headcount. Review integrity checks or document audit evidence below."
          >
            <template #button>
              <AppButton
                variant="secondary-gray"
                size="sm"
                @click="router.push('/pms/integrity-checks')"
              >
                Open Checks
                <template #icon-right><ExternalLink :size="15" /></template>
              </AppButton>
            </template>
          </BaseAlert>
          <div class="table-wrap">
            <table class="erp-table">
              <thead>
                <tr>
                  <th>Rating Band</th>
                  <th>Guide</th>
                  <th>Before</th>
                  <th>Calibrated</th>
                  <th>Actual</th>
                  <th>Compliance</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="line in lines" :key="line.id">
                  <td>
                    <div class="cell-stack">
                      <span class="cell-primary">
                        {{ findRatingLevel(line.rating_level_id)?.name || 'Band' }}
                      </span>
                      <span class="cell-sub tabular-nums">
                        {{ findRatingLevel(line.rating_level_id)?.code || '' }}
                      </span>
                    </div>
                  </td>
                  <td class="tabular-nums">
                    <div class="cell-stack">
                      <span class="cell-primary">
                        {{ line.guide_percent !== null ? `${line.guide_percent.toFixed(2)}%` : 'None' }}
                      </span>
                      <span class="cell-sub">
                        {{ guideLimit(calibration.headcount, line.guide_percent) !== null ? `Max ${guideLimit(calibration.headcount, line.guide_percent)} staff` : 'Uncapped' }}
                      </span>
                    </div>
                  </td>
                  <td class="tabular-nums">{{ line.employee_count }}</td>
                  <td class="count-input-cell">
                    <span v-if="isReleased" class="tabular-nums cell-primary">
                      {{ line.calibrated_count ?? line.employee_count }}
                    </span>
                    <FormInput
                      v-else
                      :model-value="line.calibrated_count ?? line.employee_count"
                      type="number"
                      size="sm"
                      @update:model-value="updateCalibratedCount(line.id, $event)"
                    />
                  </td>
                  <td class="tabular-nums">{{ line.actual_percent.toFixed(2) }}%</td>
                  <td>
                    <BaseBadge
                      :color="isLineWithinGuide(line, calibration.headcount) ? 'success' : 'error'"
                      size="sm"
                    >
                      {{ isLineWithinGuide(line, calibration.headcount) ? 'Within Guide' : 'Over Ceiling' }}
                    </BaseBadge>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <div
            v-if="!calibration.is_within_guide || calibration.justification"
            class="justification-stack"
          >
            <FormRichText
              :model-value="calibration.justification || ''"
              label="Outside-Guide Justification"
              :required="!calibration.is_within_guide && policy === 'justify'"
              :max-length="5000"
              :disabled="isReleased"
              @update:model-value="calibration.justification = $event"
            />
            <FormFileUpload
              v-model="calibration.evidence_attachments"
              label="Supporting Audit Evidence"
              :disabled="isReleased"
              accept=".pdf,.xlsx,.jpg,.png"
            />
          </div>
        </div>
        <div v-else-if="activeTab === 'appraisals'" class="detail-card">
          <div class="section-head">
            <div>
              <h2 class="section-title">Appraisals</h2>
              <p class="section-desc">
                Adjusting a score needs a note and always preserves the original total.
              </p>
            </div>
          </div>
          <div class="table-wrap">
            <table class="erp-table">
              <thead>
                <tr>
                  <th>Appraisal</th>
                  <th>Employee</th>
                  <th>Original Total</th>
                  <th>Calibrated Score</th>
                  <th>Band</th>
                  <th class="th-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="appraisals.length === 0">
                  <td colspan="6" class="td-empty">
                    No appraisals exist for this unit and period yet.
                  </td>
                </tr>
                <tr v-for="appraisal in appraisals" :key="appraisal.id">
                  <td class="tabular-nums">
                    <span class="cell-primary">{{ appraisal.code }}</span>
                  </td>
                  <td>
                    <span class="cell-primary">{{ findEmployee(appraisal.employee_id)?.name || '—' }}</span>
                  </td>
                  <td class="tabular-nums">
                    {{ appraisal.total_score !== null ? `${appraisal.total_score.toFixed(2)}%` : '—' }}
                  </td>
                  <td class="tabular-nums">
                    <div class="cell-stack">
                      <span class="cell-primary">
                        {{ appraisal.calibrated_score !== null ? `${appraisal.calibrated_score.toFixed(2)}%` : `${getFinalScore(appraisal)?.toFixed(2) ?? '—'}%` }}
                      </span>
                      <span v-if="appraisal.calibration_note" class="cell-sub">
                        {{ appraisal.calibration_note }}
                      </span>
                    </div>
                  </td>
                  <td>
                    <BaseBadge v-if="appraisal.rating_level_id" color="indigo" size="sm">
                      {{ findRatingLevel(appraisal.rating_level_id)?.name || '—' }}
                    </BaseBadge>
                  </td>
                  <td class="td-actions">
                    <button
                      type="button"
                      class="btn-action-dots"
                      aria-label="Adjust calibrated score"
                      @click="openScoreModal(appraisal)"
                    >
                      <Edit2 :size="16" />
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
        <div v-else class="detail-card">
          <div class="kv-grid-3">
            <div class="kv-item">
              <span class="kv-label">Entity</span>
              <span class="kv-value">{{ entityName(calibration.entity_id) }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Released At</span>
              <span class="kv-value">
                {{ calibration.released_at ? formatDisplayDate(calibration.released_at) : 'Unreleased' }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Distribution</span>
              <span class="kv-value">
                {{ calibration.distribution_snapshot ? `Frozen at release (${calibration.distribution_snapshot.length} levels)` : 'Still open to change' }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Period</span>
              <span class="kv-value">{{ findPeriod(calibration.performance_period_id)?.name || '—' }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Calibration Panel</span>
              <span class="kv-value">{{ findCommittee(calibration.committee_id)?.name || '—' }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Session Date</span>
              <span class="kv-value tabular-nums">{{ calibration.held_at ? formatDisplayDate(calibration.held_at) : '—' }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Approved By</span>
              <span class="kv-value">{{ findEmployee(calibration.approved_by_employee_id)?.name || '—' }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Released By</span>
              <span class="kv-value">{{ findEmployee(calibration.released_by_employee_id)?.name || '—' }}</span>
            </div>
          </div>
        </div>
        <ActivityLogSection :entries="activityEntries" />
      </div>
      <ApprovalWorkflowRail
        v-model:collapsed="railCollapsed"
        v-model:resolution="decision"
        v-model:remark="decisionRemark"
        :can-decide="!isReleased"
        decision-title="Calibration Sign-Off"
        decision-description="Verify distribution credibility against framework guide ceilings and release results."
        :resolution-options="decisionOptions"
        :resolution-error="decisionError"
        :submit-disabled="!!blockingReason"
        :submit-disabled-reason="blockingReason"
        :status-summary="approvalOutcome"
        steps-title="Calibration Steps"
        :steps="approvalSteps"
        @submit="submitDecision"
      />
    </div>
    <QuickCreateModal
      v-model:show="scoreModalOpen"
      title="Set Calibrated Score"
      submitLabel="Save"
      @submit="saveCalibratedScore"
    >
      <FormInput
        v-model="scoreForm.calibrated_score"
        type="number"
        label="Calibrated Score (%)"
        required
        :error="scoreErrors.score"
      />
      <FormTextarea
        v-model="scoreForm.calibration_note"
        label="Calibration Note"
        required
        :rows="3"
        :error="scoreErrors.note"
      />
    </QuickCreateModal>
  </div>
  <div v-else class="detail-page">
    <AppBreadcrumb :items="breadcrumbs" :noMargin="true" />
    <section class="detail-card">
      <BaseAlert
        type="subtle"
        status="warning"
        title="Calibration Not Found"
        description="The requested calibration could not be found."
      />
    </section>
  </div>
</template>

<style scoped>
.detail-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  width: 100%;
}

.top-bar-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.top-bar-actions {
  display: inline-flex;
  align-items: center;
  gap: 10px;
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

.detail-card {
  background: var(--alias-color-background-surface-elevated);
  border: 1px solid var(--alias-color-border-subtle);
  border-radius: var(--alias-radius-2xl, 16px);
  padding: 20px 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.hero-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.hero-badges {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.hero-title {
  margin: 0;
  color: var(--alias-color-text-secondary);
  font-size: var(--qmt-font-size-xl);
  font-weight: 600;
}

.hero-sub {
  margin: 4px 0 0;
  color: var(--alias-color-text-tertiary);
  font-size: var(--qmt-font-size-sm);
}

.summary-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px 20px;
}

.kv-strong {
  font-size: var(--qmt-font-size-lg);
  font-weight: 600;
}

.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.section-title {
  margin: 0;
  color: var(--alias-color-text-secondary);
  font-size: var(--qmt-font-size-md);
  font-weight: 600;
}

.section-desc {
  margin: 2px 0 0;
  color: var(--alias-color-text-tertiary);
  font-size: var(--qmt-font-size-sm);
}

.section-actions {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  gap: 8px;
}

.table-wrap {
  border: 1px solid var(--alias-color-border-subtle);
  border-radius: var(--alias-radius-xl, 12px);
  overflow-x: auto;
}

.count-input-cell {
  max-width: 140px;
}

.justification-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.table-wrap td:first-child {
  min-width: 180px;
}

.table-wrap .tabular-nums {
  white-space: nowrap;
}

.cell-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.cell-primary {
  color: var(--alias-color-text-secondary);
  font-size: var(--qmt-font-size-sm);
  font-weight: 500;
}

.cell-sub {
  color: var(--alias-color-text-tertiary);
  font-size: var(--qmt-font-size-xs);
}

.td-empty {
  text-align: left;
  padding: 24px 16px;
  color: var(--alias-color-text-tertiary);
  font-size: var(--qmt-font-size-sm);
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
  color: var(--alias-color-text-tertiary);
  font-size: var(--qmt-font-size-xs);
  font-weight: 500;
}

.kv-value {
  color: var(--alias-color-text-secondary);
  font-size: var(--qmt-font-size-sm);
  font-weight: 500;
}

@media (max-width: 1120px) {
  .split-layout,
  .split-layout.is-rail-collapsed {
    grid-template-columns: 1fr;
  }

  .summary-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .kv-grid-3 {
    grid-template-columns: 1fr;
  }
}
</style>
