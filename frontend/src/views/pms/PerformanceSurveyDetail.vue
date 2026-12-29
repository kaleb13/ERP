<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  CalendarClock,
  CheckCircle2,
  Download,
  Edit2,
  FileDown,
  ListChecks,
  Lock,
  MoreVertical,
  Percent,
  Play,
  Printer,
  Sliders,
  Users
} from 'lucide-vue-next';
import ActivityLogSection from '../../components/common/ui/ActivityLogSection.vue';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import BaseTabs from '../../components/common/navigation/BaseTabs.vue';
import BaseTooltip from '../../components/common/ui/BaseTooltip.vue';
import FormFileUpload from '../../components/common/forms/FormFileUpload.vue';
import MetricCard from '../../components/common/ui/MetricCard.vue';
import PerformanceSurveyResponsesTab from './PerformanceSurveyResponsesTab.vue';
import { useToast } from '../../composables/useToast';
import { formatDisplayDate } from '../../utils/dateFormat';
import { entityName, findPeriod } from './evaluationSharedData';
import {
  deleteResponses,
  describeRespondent,
  draftScore,
  findCriteriaSet,
  getLeafCriteria,
  getSurveyResponses,
  moveSurveyTo,
  performanceSurveysStore,
  refreshSurveyTotals,
  respondentTypeLabel,
  responseToDraft,
  saveResponseDraft,
  surveyConductorLabel,
  surveyGroupLabel,
  surveyResponsesStore,
  surveyScopeLabel,
  surveyStateColor,
  surveyStateLabel,
  type ResponseDraft,
  type SurveyState
} from './performanceSurveyData';
import { getPmsRecordActivityLogs, recordPmsActivityChange } from './pmsActivityLogData';
import {
  triggerDossierPrint,
  triggerDossierDownload,
  triggerDossierCsvExport,
  type DossierExportSpec
} from './pmsDossierExport';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const surveyId = computed(() => Number(route.params.id));
const survey = computed(() => performanceSurveysStore.value.find((item) => item.id === surveyId.value) ?? null);
const activeTab = ref('responses');
const responsesTab = ref<InstanceType<typeof PerformanceSurveyResponsesTab> | null>(null);

const isAnalysed = computed(() => survey.value?.survey_state_lookup_value_id === 'analysed');
const isOpen = computed(() => survey.value?.survey_state_lookup_value_id === 'open');
const responses = computed(() => (survey.value ? getSurveyResponses(survey.value.id) : []));
const leafCount = computed(() => (survey.value ? getLeafCriteria(survey.value.evaluation_criteria_set_id).length : 0));
const criteriaSetName = computed(() => findCriteriaSet(survey.value?.evaluation_criteria_set_id ?? null)?.name ?? '—');

const resultScoreLabel = computed(() =>
  survey.value && survey.value.result_score !== null ? `${survey.value.result_score.toFixed(2)}%` : '—'
);
const resultScoreNote = computed(() => {
  switch (survey.value?.survey_state_lookup_value_id) {
    case 'analysed': return 'Frozen mean of all responses';
    case 'closed': return 'Provisional until analysed';
    default: return 'Calculated when closed';
  }
});
const responseCountLabel = computed(() => (survey.value?.response_count ?? responses.value.length).toLocaleString());
const responseNote = computed(() => {
  if (survey.value?.survey_state_lookup_value_id === 'draft' && responses.value.length > 0) return 'Counted once opened';
  const population = survey.value?.population_size;
  if (!population) return 'Population not set';
  const rate = ((survey.value?.response_count ?? 0) / population) * 100;
  return `${rate.toFixed(1)}% of ${population.toLocaleString()} people`;
});

const activityEntries = computed(() => getPmsRecordActivityLogs('performance_survey', survey.value?.id));

const breadcrumbs = computed<BreadcrumbItem[]>(() => [
  { label: 'Performance Surveys', to: '/pms/surveys' },
  { label: survey.value?.name ?? 'Survey' }
]);

const tabs = computed(() => [
  { id: 'responses', label: 'Responses', icon: Users, count: responses.value.length },
  { id: 'overview', label: 'Overview', icon: Sliders }
]);

function plainText(html: string|null|undefined) {
  return html && html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim() || '—';
}

function dossierPayload(): DossierExportSpec {
  const current = survey.value;
  return {
    title: current?.name || 'Performance Survey',
    code: current?.code || 'PSV',
    statusLabel: current ? surveyStateLabel(current.survey_state_lookup_value_id) : '',
    metadata: [
      { label: 'Entity', value: entityName(current?.entity_id) },
      {
        label: 'Period',
        value: findPeriod(current?.performance_period_id)?.name || '—'
      },
      {
        label: 'Criteria Set',
        value: criteriaSetName.value
      },
      { label: 'Scope', value: current ? surveyScopeLabel(current) : '—' },
      { label: 'Responses', value: String(responses.value.length) },
      { label: 'Result Score', value: resultScoreLabel.value }
    ],
    tableTitle: 'Survey Responses',
    columns: ['Respondent', 'Type', 'Score', 'Submitted', 'Comment'],
    rows: responses.value.map((response) => {
      const respondent = describeRespondent(response, true);
      return [
        respondent.name, respondentTypeLabel(response.respondent_type_lookup_value_id), response.score !== null ? `${response.score.toFixed(2)}%` : '—', formatDisplayDate(response.submitted_at), respondent.commentText
      ];
    })
  };
}

function printDossier() {
  triggerDossierPrint(dossierPayload());
}

function downloadDossier() {
  triggerDossierDownload(dossierPayload());
}

function exportCsv() {
  triggerDossierCsvExport(dossierPayload());
}

function moveTo(state: SurveyState) {
  const current = survey.value;
  if (!current) return;
  const result = moveSurveyTo(current, state);
  if (!result.ok) {
    toast.error('Status Not Changed', result.error ?? '');
    return;
  }
  const frozen = `${current.response_count} responses at ${current.result_score?.toFixed(2)}%`;
  recordPmsActivityChange({
    entityKind: 'performance_survey',
    recordId: current.id,
    action: state === 'analysed' ? `analysed the survey and froze ${frozen}` : `changed survey status to ${surveyStateLabel(state)}`,
    category: 'status'
  });
  toast.success(`Survey ${surveyStateLabel(state)}`, state === 'analysed' ? `Frozen with ${frozen}.` : `${current.code} updated.`);
}

const headerActions = computed<DropdownMenuItem[]>(() => {
  const current = survey.value;
  if (!current) return [];
  const items: DropdownMenuItem[] = [
    {
      key: 'edit',
      label: 'Edit',
      icon: Edit2,
      disabled: isAnalysed.value,
      onClick: () => router.push(`/pms/surveys/${current.id}/edit`)
    },
    { key: 'download', label: 'Download', icon: Download, onClick: downloadDossier },
    { key: 'print', label: 'Print', icon: Printer, onClick: printDossier },
    { key: 'export', label: 'Export', icon: FileDown, onClick: exportCsv }
  ];
  switch (current.survey_state_lookup_value_id) {
    case 'draft':
      items.push({ key: 'open', label: 'Open Survey', icon: Play, tone: 'success', onClick: () => moveTo('open') });
      break;
    case 'open':
      items.push({ key: 'close', label: 'Close Survey', icon: Lock, tone: 'warning', onClick: () => moveTo('closed') });
      break;
    case 'closed':
      items.push({ key: 'analyse', label: 'Analyse', icon: CheckCircle2, tone: 'success', onClick: () => moveTo('analysed') });
      break;
  }
  return items;
});

function loadDraft(id: number): ResponseDraft {
  return responseToDraft(
    surveyResponsesStore.value.find((response) => response.id === id)!,
    survey.value!.evaluation_criteria_set_id
  );
}

function saveResponse(draft: ResponseDraft) {
  const current = survey.value;
  if (!current || !isOpen.value) return;
  const score = draftScore(draft, current.evaluation_criteria_set_id).toFixed(2);
  saveResponseDraft(current, draft);
  refreshSurveyTotals(current);
  recordPmsActivityChange({
    entityKind: 'performance_survey',
    recordId: current.id,
    action: `${draft.id > 0 ? 'updated' : 'recorded'} ${respondentTypeLabel(draft.respondent_type_lookup_value_id).toLowerCase()} response (${score}%)`,
    category: 'line'
  });
  toast.success('Response Saved', `Response score: ${score}%.`);
}

function removeResponse(id: number) {
  const current = survey.value;
  if (!current || !isOpen.value) return;
  deleteResponses([id]);
  refreshSurveyTotals(current);
  recordPmsActivityChange({
    entityKind: 'performance_survey',
    recordId: current.id,
    action: `removed response ${id}`,
    category: 'line'
  });
  toast.success('Response Deleted', `${current.code} updated.`);
}

onMounted(async () => {
  if (route.query.recordResponse !== '1') return;
  await nextTick();
  responsesTab.value?.openNew();
  router.replace({ path: route.path });
});

watch(surveyId, () => {
  activeTab.value = 'responses';
});
</script>

<template>
  <div v-if="survey" class="detail-page">
    <div class="top-bar-row">
      <AppBreadcrumb :items="breadcrumbs" :noMargin="true">
        <template #badge>
          <BaseBadge :color="surveyStateColor(survey.survey_state_lookup_value_id)" size="sm">
            {{ surveyStateLabel(survey.survey_state_lookup_value_id) }}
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
    <div class="detail-card">
      <div class="hero-head">
        <div class="hero-title-wrap">
          <h1 class="hero-title">{{ survey.name }}</h1>
          <p class="hero-sub">
            <span class="tabular-nums">{{ survey.code }}</span>
            · {{ findPeriod(survey.performance_period_id)?.name || 'Period' }} · {{ surveyScopeLabel(survey) }}
          </p>
        </div>
        <BaseTooltip
          v-if="isAnalysed"
          text="The response count and score can no longer change."
        >
          <BaseBadge color="blue" size="sm">Frozen</BaseBadge>
        </BaseTooltip>
      </div>
      <div class="metrics-grid">
        <MetricCard
          size="sm"
          label="Result Score"
          :value="resultScoreLabel"
          :show-supporting-text="true"
          :supporting-text="resultScoreNote"
          :trailing-icon="true"
          :icon="Percent"
          icon-tone="purple"
        />
        <MetricCard
          size="sm"
          label="Responses"
          :value="responseCountLabel"
          :show-supporting-text="true"
          :supporting-text="responseNote"
          :trailing-icon="true"
          :icon="Users"
          icon-tone="brand"
        />
        <MetricCard
          size="sm"
          label="Rated Criteria"
          :value="leafCount"
          :show-supporting-text="true"
          :supporting-text="criteriaSetName"
          :trailing-icon="true"
          :icon="ListChecks"
          icon-tone="indigo"
        />
        <MetricCard
          size="sm"
          label="Closes"
          :value="formatDisplayDate(survey.closes_at)"
          :show-supporting-text="true"
          :supporting-text="survey.opens_at ? `Opens ${formatDisplayDate(survey.opens_at)}` : 'Opening date not set'"
          :trailing-icon="true"
          :icon="CalendarClock"
          icon-tone="info"
        />
      </div>
      <BaseTabs v-model="activeTab" :tabs="tabs" type="rounded" size="sm" />
    </div>
    <PerformanceSurveyResponsesTab
      v-if="activeTab === 'responses'"
      ref="responsesTab"
      title="Responses"
      :print-title="survey.name"
      :print-code="survey.code"
      subtitle="Open a response to see the rating, weighted score and comment for each criterion."
      :rows="responses"
      :load-draft="loadDraft"
      :set-id="survey.evaluation_criteria_set_id"
      :entity-id="survey.entity_id"
      :group-id="survey.stakeholder_group_id"
      :window="{ opens_at: survey.opens_at, closes_at: survey.closes_at }"
      :can-edit="isOpen"
      @save="saveResponse"
      @remove="removeResponse"
    />
    <div v-else class="detail-card">
      <div class="kv-grid-3">
        <div class="kv-item">
          <span class="kv-label">Code</span>
          <span class="kv-value tabular-nums">{{ survey.code }}</span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Entity</span>
          <span class="kv-value">{{ entityName(survey.entity_id) }}</span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Period</span>
          <span class="kv-value">{{ findPeriod(survey.performance_period_id)?.name || '—' }}</span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Criteria Set</span>
          <span class="kv-value">{{ criteriaSetName }}</span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Scope</span>
          <span class="kv-value">{{ surveyScopeLabel(survey) }}</span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Group</span>
          <span class="kv-value">{{ surveyGroupLabel(survey) }}</span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Opens</span>
          <span class="kv-value tabular-nums">{{ formatDisplayDate(survey.opens_at) }}</span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Closes</span>
          <span class="kv-value tabular-nums">{{ formatDisplayDate(survey.closes_at) }}</span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Population</span>
          <span class="kv-value tabular-nums">{{ survey.population_size?.toLocaleString() ?? '—' }}</span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Conducted By</span>
          <span class="kv-value">{{ surveyConductorLabel(survey) }}</span>
        </div>
        <div class="kv-item">
          <span class="kv-label">State</span>
          <BaseBadge :color="survey.state === 'active' ? 'success' : 'gray'" size="sm">
            {{ survey.state === 'active' ? 'Active' : 'Inactive' }}
          </BaseBadge>
        </div>
      </div>
      <BaseCollapsible
        v-if="survey.report_attachments.length > 0"
        title="Report"
        chevron-position="inline"
        :default-open="false"
        radius="md"
      >
        <FormFileUpload :model-value="survey.report_attachments" :disabled="true" accept=".pdf,.xlsx,.docx" />
        <template #header-right>
          <span class="file-count-note tabular-nums">
            {{ survey.report_attachments.length }} {{ survey.report_attachments.length === 1 ? 'file' : 'files' }}
          </span>
        </template>
      </BaseCollapsible>
      <div class="kv-item">
        <span class="kv-label">Method</span>
        <span class="kv-value">{{ plainText(survey.method) }}</span>
      </div>
    </div>
    <ActivityLogSection :entries="activityEntries" />
  </div>
  <div v-else class="detail-page">
    <AppBreadcrumb :items="breadcrumbs" :noMargin="true" />
    <section class="detail-card">
      <BaseAlert
        type="subtle"
        status="warning"
        title="Survey Not Found"
        description="The requested survey could not be found."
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

.metrics-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}

.kv-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px 20px;
}

.kv-item {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
}

.kv-item--full {
  grid-column: 1 / -1;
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

.file-count-note {
  color: var(--alias-color-text-tertiary);
  font-size: var(--qmt-font-size-xs);
}

@media (max-width: 1280px) {
  .metrics-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 960px) {
  .kv-grid-3 {
    grid-template-columns: 1fr;
  }
}
</style>
