<script setup lang="ts">
import FormToggle from '../../../components/common/forms/FormToggle.vue';
import { ref, computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  MoreVertical,
  Edit2,
  GitBranch,
  Lock,
  CheckCircle2,
  RefreshCw,
  ExternalLink,
  Check,
  Minus,
  CornerDownRight
} from 'lucide-vue-next';
import {
  AppBreadcrumb,
  BaseAlert,
  BaseBadge,
  BaseButton,
  BaseDropdownMenu,
  MetricCard,
  UnderlineTabs
} from '../../../components/common';
import type { BreadcrumbItem } from '../../../components/common/navigation/AppBreadcrumb.vue';
import type { UnderlineTabItem } from '../../../components/common/navigation/UnderlineTabs.vue';
import type { DropdownMenuItem } from '../../../components/common/overlays/BaseDropdownMenu.vue';
import { useToast } from '../../../composables/useToast';
import { formatDisplayDate } from '../../../utils/dateFormat';
import {
  frameworksStore,
  initiativeCriteriaStore,
  retentionRulesStore,
  frameworkTypeOptions,
  publicationStateOptions,
  periodTypeOptions,
  annualResultMethodOptions,
  shortServiceRuleOptions,
  trackingDepthOptions,
  teamTypeOptions,
  distributionPolicyOptions,
  distributionScopeOptions,
  sliceMatchOptions,
  weightModeOptions,
  scoringMethodOptions,
  perspectiveRoleOptions,
  scorecardSubjectOptions,
  planningModeOptions,
  accountabilityHolderRuleOptions,
  performanceMandateOptions,
  readinessCheckOptions,
  ratingScaleOptions,
  lookupValueStatusOptions,
  getFrameworkById,
  getDirectiveById,
  getEntityLabel,
  getEmployeeLabel,
  getOptionLabel,
  getPublicationStateColor,
  getPerspectiveRoleColor,
  getDisposalColor,
  getFrameworkPerspectives,
  getFrameworkScorecardLevels,
  getFrameworkObjectiveLevels,
  getFrameworkReadinessItems,
  getBlockingReadinessGaps,
  cloneFrameworkVersion,
  runReadinessCheckEvaluation,
  formatRetentionPolicySentence
} from './pmsFrameworkData';
import { useRecordStatusActions } from './statusActions';
import { DEFAULT_PERSPECTIVE_COLOUR } from './pmsFrameworkData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();
const { openRecordState } = useRecordStatusActions();

const frameworkId = computed(() => Number(route.params.id));
const framework = computed(() => getFrameworkById(frameworkId.value));

const isEditableDraft = computed(
  () => !framework.value?.locked_at && framework.value?.publication_state_lookup_value_id === 'draft'
);

const moreMenuItems = computed<DropdownMenuItem[]>(() => {
  if (!framework.value) return [];
  const items: DropdownMenuItem[] = [];
  if (!framework.value.locked_at && framework.value.publication_state_lookup_value_id === 'draft') {
    items.push({
      key: 'edit',
      label: 'Edit',
      icon: Edit2,
      onClick: () => router.push(`/pms/frameworks/create?editId=${framework.value!.id}`)
    });
  }
  items.push({
    key: 'version',
    label: 'Create Version',
    icon: GitBranch,
    onClick: () => handleNewVersion()
  });
  if (framework.value.publication_state_lookup_value_id === 'published' && !framework.value.locked_at) {
    items.push({
      key: 'lock',
      label: 'Lock Version',
      icon: Lock,
      tone: 'warning',
      onClick: () => handleLockVersion()
    });
  }
  return items;
});

type DetailTab = 'overview' | 'perspectives' | 'scorecard_levels' | 'objective_levels' | 'governance';
const activeTab = ref<DetailTab>('overview');

const perspectives = computed(() =>
  framework.value ? getFrameworkPerspectives(framework.value.id) : []
);
const scorecardLevels = computed(() =>
  framework.value ? getFrameworkScorecardLevels(framework.value.id) : []
);
const objectiveLevels = computed(() =>
  framework.value ? getFrameworkObjectiveLevels(framework.value.id) : []
);
const readinessItems = computed(() =>
  framework.value
    ? getFrameworkReadinessItems(framework.value.id, framework.value.entity_id)
    : []
);
const blockingGaps = computed(() =>
  framework.value ? getBlockingReadinessGaps(framework.value) : []
);
const linkedDirective = computed(() =>
  framework.value ? getDirectiveById(framework.value.performance_directive_id) : null
);
const clonedFromFramework = computed(() =>
  framework.value?.cloned_from_id ? getFrameworkById(framework.value.cloned_from_id) : null
);
const lineageVersions = computed(() => {
  if (!framework.value) return [];
  return frameworksStore
    .filter(
      (f) => f.code === framework.value!.code && f.entity_id === framework.value!.entity_id
    )
    .sort((a, b) => b.version - a.version);
});

const linkedCriteria = computed(() => {
  if (!framework.value) return [];
  return initiativeCriteriaStore.filter(
    (c) =>
      c.performance_framework_id === framework.value!.id ||
      c.performance_framework_id === null
  );
});

const linkedRetentionRules = computed(() => {
  if (!framework.value) return [];
  return retentionRulesStore.filter(
    (r) =>
      r.performance_framework_id === framework.value!.id ||
      (r.performance_framework_id === null &&
        (r.entity_id === null || r.entity_id === framework.value!.entity_id))
  );
});

const defaultWeightSum = computed(() =>
  perspectives.value
    .filter((p) => p.state === 1)
    .reduce((sum, p) => sum + (Number(p.default_weight_percent) || 0), 0)
);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Performance Frameworks', to: '/pms/frameworks' },
  { label: framework.value ? `${framework.value.name} (v${framework.value.version})` : 'Not Found' }
]);

const tabs = computed<UnderlineTabItem<DetailTab>[]>(() => [
  { id: 'overview', label: 'Overview' },
  {
    id: 'perspectives',
    label: 'Perspectives',
    count: framework.value?.uses_perspectives ? perspectives.value.length : 0
  },
  { id: 'scorecard_levels', label: 'Scorecard Levels', count: scorecardLevels.value.length },
  { id: 'objective_levels', label: 'Objective Levels', count: objectiveLevels.value.length },
  { id: 'governance', label: 'Governance', count: readinessItems.value.length }
]);

// ─── Version Diff vs Cloned Source (J1 Stage 7) ───
const versionDiffRows = computed(() => {
  if (!framework.value || !clonedFromFramework.value) return [];
  const curr = framework.value;
  const prev = clonedFromFramework.value;
  const fields: Array<{ label: string; prevVal: string; currVal: string }> = [
    {
      label: 'Evaluation Rhythm',
      prevVal: getOptionLabel(periodTypeOptions, prev.evaluation_period_type_lookup_value_id),
      currVal: getOptionLabel(periodTypeOptions, curr.evaluation_period_type_lookup_value_id)
    },
    {
      label: 'Distribution Policy',
      prevVal: getOptionLabel(distributionPolicyOptions, prev.distribution_policy_lookup_value_id),
      currVal: getOptionLabel(distributionPolicyOptions, curr.distribution_policy_lookup_value_id)
    },
    {
      label: 'Scoring Method',
      prevVal: getOptionLabel(scoringMethodOptions, prev.default_scoring_method_lookup_value_id),
      currVal: getOptionLabel(scoringMethodOptions, curr.default_scoring_method_lookup_value_id)
    },
    {
      label: 'Team Max Members',
      prevVal: prev.team_max_members !== null ? String(prev.team_max_members) : '—',
      currVal: curr.team_max_members !== null ? String(curr.team_max_members) : '—'
    },
    {
      label: 'Max Measures',
      prevVal: prev.max_measures !== null ? String(prev.max_measures) : '—',
      currVal: curr.max_measures !== null ? String(curr.max_measures) : '—'
    },
    {
      label: 'Use Perspectives',
      prevVal: prev.uses_perspectives ? 'Yes' : 'No',
      currVal: curr.uses_perspectives ? 'Yes' : 'No'
    },
    {
      label: 'Use Weights',
      prevVal: prev.uses_weights ? 'Yes' : 'No',
      currVal: curr.uses_weights ? 'Yes' : 'No'
    },
    {
      label: 'Use Incentives',
      prevVal: prev.uses_incentive ? 'Yes' : 'No',
      currVal: curr.uses_incentive ? 'Yes' : 'No'
    }
  ];
  return fields.filter((f) => f.prevVal !== f.currVal);
});

// ─── Lifecycle Transitions ───
const handleSubmitForApproval = () => {
  if (!framework.value) return;
  if (blockingGaps.value.length > 0) {
    toast.error(
      'Readiness Gate Blocked',
      `Resolve or waive ${blockingGaps.value.length} blocking readiness item(s) before submitting.`
    );
    activeTab.value = 'governance';
    return;
  }
  framework.value.publication_state_lookup_value_id = 'pending_approval';
  framework.value.publication_workflow_id = 'WF-PMS-PUB-01';
  toast.success('Submitted for Approval', `${framework.value.name} sent for publication approval.`);
};

const handlePublish = () => {
  if (!framework.value) return;
  if (blockingGaps.value.length > 0) {
    toast.error(
      'Readiness Gate Blocked',
      `Resolve or waive ${blockingGaps.value.length} blocking readiness item(s) before publishing.`
    );
    activeTab.value = 'governance';
    return;
  }
  framework.value.publication_state_lookup_value_id = 'published';
  framework.value.published_at = new Date().toISOString();
  framework.value.published_by_employee_id = '201';
  toast.success('Framework Published', `${framework.value.name} v${framework.value.version} is now live.`);
};

const handleLockVersion = () => {
  if (!framework.value) return;
  framework.value.locked_at = new Date().toISOString();
  toast.info(
    'Version Locked',
    `${framework.value.code} v${framework.value.version} is now read-only (pinned by active period).`
  );
};

const handleNewVersion = () => {
  if (!framework.value) return;
  const created = cloneFrameworkVersion(framework.value.id, {
    mode: 'new_version',
    effectiveFrom: new Date().toISOString().split('T')[0],
    changeReason: `Next version created from ${framework.value.code} v${framework.value.version}`
  });
  if (created) {
    toast.success('New Version Created', `${created.code} v${created.version} created in draft.`);
    router.push(`/pms/frameworks/create?editId=${created.id}`);
  }
};

const handleRunChecks = () => {
  if (!framework.value) return;
  const count = runReadinessCheckEvaluation(
    framework.value.entity_id || undefined,
    framework.value.id
  );
  toast.success('Readiness Checks Executed', `${count} check(s) re-evaluated against live configuration.`);
};

const getParentLevelName = (parentId: number | null) => {
  if (!parentId) return 'Top Tier';
  return scorecardLevels.value.find((l) => l.id === parentId)?.name || '—';
};

const getCounterpartySummary = (lvl: (typeof scorecardLevels.value)[number]) => {
  if (!lvl.requires_agreement) return 'No agreement';
  if (lvl.agreement_counterparty_mandate_lookup_value_id) {
    return `Mandate: ${getOptionLabel(performanceMandateOptions, lvl.agreement_counterparty_mandate_lookup_value_id)}`;
  }
  if (lvl.agreement_counterparty_rule_lookup_value_id) {
    const ruleLbl = getOptionLabel(
      accountabilityHolderRuleOptions,
      lvl.agreement_counterparty_rule_lookup_value_id
    );
    if (
      lvl.agreement_counterparty_rule_lookup_value_id === 'ancestor_level_head' &&
      lvl.agreement_counterparty_scorecard_level_id
    ) {
      const anc = scorecardLevels.value.find(
        (l) => l.id === lvl.agreement_counterparty_scorecard_level_id
      );
      return `${ruleLbl} (${anc?.name || '—'})`;
    }
    return ruleLbl;
  }
  return 'Direct Supervisor';
};
</script>

<template>
  <div class="detail-page">
    <div class="top-bar">
      <AppBreadcrumb :items="breadcrumbItems">
        <template v-if="framework" #badge>
          <BaseBadge :color="getPublicationStateColor(framework.publication_state_lookup_value_id)">
            {{ getOptionLabel(publicationStateOptions, framework.publication_state_lookup_value_id) }}
          </BaseBadge>
        </template>
      </AppBreadcrumb>

      <div v-if="framework" class="top-bar-actions">
        <BaseButton
          v-if="framework.publication_state_lookup_value_id === 'draft'"
          variant="primary"
          size="sm"
          @click="handleSubmitForApproval"
        >
          Submit
        </BaseButton>
        <BaseButton
          v-else-if="framework.publication_state_lookup_value_id === 'pending_approval'"
          variant="primary"
          size="sm"
          @click="handlePublish"
        >
          Submit
        </BaseButton>
        <BaseButton
          v-else
          variant="primary"
          size="sm"
          @click="handleNewVersion"
        >
          Create Version
        </BaseButton>

        <BaseDropdownMenu :items="moreMenuItems" align="right">
          <template #trigger>
            <BaseButton variant="secondary-gray" size="sm" :iconOnly="true" aria-label="More actions">
              <MoreVertical :size="16" />
            </BaseButton>
          </template>
        </BaseDropdownMenu>
      </div>
    </div>

    <div v-if="!framework" class="detail-card">
      <p class="empty-note">Performance framework record not found.</p>
    </div>

    <template v-else>
      <!-- Master Hero Workspace Card (Archetype 2: Hero + nested metrics + flush UnderlineTabs) -->
      <div class="hero-card">
        <div class="hero-top">
          <div class="hero-title-group">
            <h1 class="hero-title">{{ framework.name }}</h1>
            <div class="hero-meta tabular-nums">
              <span>{{ framework.code }}</span>
              <span>·</span>
              <span>Version {{ framework.version }}</span>
              <span>·</span>
              <span>{{ getEntityLabel(framework.entity_id) }}</span>
              <span>·</span>
              <span>Effective {{ formatDisplayDate(framework.effective_from) }}</span>
              <template v-if="linkedDirective">
                <span>·</span>
                <button
                  type="button"
                  class="inline-link"
                  @click="router.push('/pms/directives')"
                >
                  {{ linkedDirective.code }}
                  <ExternalLink :size="12" />
                </button>
              </template>
            </div>
          </div>
          <div v-if="framework.locked_at" class="lock-chip">
            <Lock :size="14" />
            <span>Version Locked</span>
          </div>
        </div>

        <BaseAlert
          v-if="framework.locked_at"
          status="info"
          type="subtle"
          title="Read-Only Rulebook Version"
          :description="`Locked on ${formatDisplayDate(framework.locked_at)} because a performance period references this version. To change rules for next year, create a new version.`"
        />

        <BaseAlert
          v-if="blockingGaps.length > 0 && framework.publication_state_lookup_value_id !== 'published'"
          status="warning"
          type="subtle"
          title="Blocking Readiness Items Open"
          :description="`${blockingGaps.length} blocking setup prerequisite${blockingGaps.length === 1 ? '' : 's'} must be satisfied or waived before publishing.`"
        >
          <template #button>
            <BaseButton variant="secondary-gray" size="xs" @click="router.push('/pms/readiness')">
              Open Readiness Checklist
              <template #icon-right><ExternalLink :size="14" /></template>
            </BaseButton>
          </template>
        </BaseAlert>

        <div class="metrics-grid">
          <MetricCard
            label="Perspectives"
            :value="framework.uses_perspectives ? perspectives.length : 'Off'"
            :subtext="framework.uses_perspectives ? `${defaultWeightSum.toFixed(0)}% default total` : 'Flat KPI mode'"
          />
          <MetricCard
            label="Scorecard Levels"
            :value="scorecardLevels.length"
            subtext="Cascading tiers"
          />
          <MetricCard
            label="Objective Levels"
            :value="objectiveLevels.length"
            subtext="Tree depths"
          />
          <MetricCard
            label="Readiness Gate"
            :value="blockingGaps.length === 0 ? 'Ready' : `${blockingGaps.length} Open`"
            :subtext="blockingGaps.length === 0 ? 'All blocking checks clear' : 'Blocking items remaining'"
          />
        </div>

        <div class="hero-tabs-flush">
          <UnderlineTabs v-model="activeTab" :tabs="tabs" :show-bottom-border="false" size="sm" color="brand" />
        </div>
      </div>

      <!-- TAB 1: Overview -->
      <div v-show="activeTab === 'overview'" class="tab-stack">
        <div class="detail-card">
          <h2 class="section-heading">Core Configuration</h2>
          <div class="kv-grid-3">
            <div class="kv-item">
              <span class="kv-label">Type</span>
              <span class="kv-value">{{ getOptionLabel(frameworkTypeOptions, framework.framework_type_lookup_value_id) }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Evaluation Rhythm</span>
              <span class="kv-value">{{ getOptionLabel(periodTypeOptions, framework.evaluation_period_type_lookup_value_id) }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Annual Result</span>
              <span class="kv-value">{{ getOptionLabel(annualResultMethodOptions, framework.annual_result_method_lookup_value_id) }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Rating Scale</span>
              <span class="kv-value">{{ getOptionLabel(ratingScaleOptions, framework.criterion_rating_scale_id) }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Scoring Method</span>
              <span class="kv-value">{{ getOptionLabel(scoringMethodOptions, framework.default_scoring_method_lookup_value_id) }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Tracking Depth</span>
              <span class="kv-value">{{ getOptionLabel(trackingDepthOptions, framework.tracking_depth_lookup_value_id) }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Weight Mode</span>
              <span class="kv-value">{{ getOptionLabel(weightModeOptions, framework.weight_mode_lookup_value_id) }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Weight Total / Score Max</span>
              <span class="kv-value tabular-nums">{{ framework.weight_total }}% / {{ framework.score_max }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Achievement Floor / Cap</span>
              <span class="kv-value tabular-nums">
                {{ framework.achievement_floor_percent ?? '—' }}% – {{ framework.achievement_cap_percent ?? '—' }}%
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Agreement / Eval Due</span>
              <span class="kv-value tabular-nums">
                {{ framework.agreement_due_days ?? '—' }}d / {{ framework.evaluation_due_days ?? '—' }}d
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Distribution Policy</span>
              <span class="kv-value">
                {{ getOptionLabel(distributionPolicyOptions, framework.distribution_policy_lookup_value_id) }}
                <template v-if="framework.distribution_scope_lookup_value_id">
                  ({{ getOptionLabel(distributionScopeOptions, framework.distribution_scope_lookup_value_id) }})
                </template>
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Slice Match</span>
              <span class="kv-value">{{ getOptionLabel(sliceMatchOptions, framework.slice_match_lookup_value_id) }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Min Service / Short Rule</span>
              <span class="kv-value tabular-nums">
                {{ framework.min_service_months ?? '—' }} mo · {{ getOptionLabel(shortServiceRuleOptions, framework.short_service_rule_lookup_value_id) }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Guide Caps (Obj / Meas)</span>
              <span class="kv-value tabular-nums">
                {{ framework.min_objectives ?? '—' }}–{{ framework.max_objectives ?? '—' }} obj ·
                {{ framework.min_measures ?? '—' }}–{{ framework.max_measures ?? '—' }} meas
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Sharing Status</span>
              <span class="kv-value">{{ getOptionLabel(lookupValueStatusOptions, framework.status_lookup_value_id) }}</span>
            </div>
          </div>

          <div v-if="framework.description" class="narrative-block">
            <span class="kv-label">Description</span>
            <p class="narrative-text">{{ framework.description }}</p>
          </div>
        </div>

        <div class="detail-card">
          <h2 class="section-heading">Feature Switches</h2>
          <div class="flags-grid">
            <div class="flag-chip">
              <Check v-if="framework.uses_perspectives" :size="15" class="flag-on" />
              <Minus v-else :size="15" class="flag-off" />
              <span>Perspectives</span>
            </div>
            <div class="flag-chip">
              <Check v-if="framework.uses_weights" :size="15" class="flag-on" />
              <Minus v-else :size="15" class="flag-off" />
              <span>Weights</span>
            </div>
            <div class="flag-chip">
              <Check v-if="framework.uses_team_review" :size="15" class="flag-on" />
              <Minus v-else :size="15" class="flag-off" />
              <span>
                Team Review
                <template v-if="framework.uses_team_review && framework.team_type_lookup_value_id">
                  ({{ getOptionLabel(teamTypeOptions, framework.team_type_lookup_value_id) }})
                </template>
              </span>
            </div>
            <div class="flag-chip">
              <Check v-if="framework.uses_stakeholder_evaluation" :size="15" class="flag-on" />
              <Minus v-else :size="15" class="flag-off" />
              <span>Stakeholder Evaluation</span>
            </div>
            <div class="flag-chip">
              <Check v-if="framework.uses_incentive" :size="15" class="flag-on" />
              <Minus v-else :size="15" class="flag-off" />
              <span>Incentive Plans</span>
            </div>
            <div class="flag-chip">
              <Check v-if="framework.uses_measure_dimensions" :size="15" class="flag-on" />
              <Minus v-else :size="15" class="flag-off" />
              <span>Measure Dimensions</span>
            </div>
            <div class="flag-chip">
              <Check v-if="framework.uses_measure_standards" :size="15" class="flag-on" />
              <Minus v-else :size="15" class="flag-off" />
              <span>Measure Standards</span>
            </div>
            <div class="flag-chip">
              <Check v-if="framework.forbid_self_approval" :size="15" class="flag-on" />
              <Minus v-else :size="15" class="flag-off" />
              <span>Forbid Self-Approval</span>
            </div>
            <div class="flag-chip">
              <Check v-if="framework.uses_capacity_check" :size="15" class="flag-on" />
              <Minus v-else :size="15" class="flag-off" />
              <span>Capacity Check</span>
            </div>
            <div class="flag-chip">
              <Check v-if="framework.report_accept_note_required" :size="15" class="flag-on" />
              <Minus v-else :size="15" class="flag-off" />
              <span>Report Accept Note</span>
            </div>
          </div>
        </div>

        <!-- Version Lineage & Diff (J1 Stage 7) -->
        <div class="detail-card">
          <h2 class="section-heading">Version Lineage</h2>
          <div class="kv-grid-3">
            <div class="kv-item">
              <span class="kv-label">Cloned From</span>
              <span class="kv-value">
                <button
                  v-if="clonedFromFramework"
                  type="button"
                  class="inline-link"
                  @click="router.push(`/pms/frameworks/${clonedFromFramework.id}`)"
                >
                  {{ clonedFromFramework.code }} v{{ clonedFromFramework.version }}
                  <ExternalLink :size="12" />
                </button>
                <span v-else>Original Seed</span>
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Published By</span>
              <span class="kv-value">{{ getEmployeeLabel(framework.published_by_employee_id) }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Published At</span>
              <span class="kv-value tabular-nums">
                {{ framework.published_at ? formatDisplayDate(framework.published_at) : '—' }}
              </span>
            </div>
          </div>

          <div v-if="versionDiffRows.length > 0" class="diff-wrap">
            <span class="kv-label">Differences vs {{ clonedFromFramework?.code }} v{{ clonedFromFramework?.version }}</span>
            <div class="table-scroll-x">
              <table class="erp-table">
                <thead>
                  <tr>
                    <th>Setting</th>
                    <th>Source Value</th>
                    <th>Current Version</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="d in versionDiffRows" :key="d.label">
                    <td>{{ d.label }}</td>
                    <td>{{ d.prevVal }}</td>
                    <td>{{ d.currVal }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div v-if="lineageVersions.length > 1" class="diff-wrap">
            <span class="kv-label">All Versions in Lineage ({{ framework.code }})</span>
            <div class="table-scroll-x">
              <table class="erp-table">
                <thead>
                  <tr>
                    <th>Version</th>
                    <th>Effective From</th>
                    <th>Effective To</th>
                    <th>Publication</th>
                    <th>Lock Status</th>
                  </tr>
                </thead>
                <tbody>
                  <tr
                    v-for="ver in lineageVersions"
                    :key="ver.id"
                    class="clickable-row"
                    @click="router.push(`/pms/frameworks/${ver.id}`)"
                  >
                    <td class="tabular-nums">v{{ ver.version }}</td>
                    <td class="tabular-nums">{{ formatDisplayDate(ver.effective_from) }}</td>
                    <td class="tabular-nums">{{ ver.effective_to ? formatDisplayDate(ver.effective_to) : 'Current' }}</td>
                    <td>
                      <BaseBadge :color="getPublicationStateColor(ver.publication_state_lookup_value_id)">
                        {{ getOptionLabel(publicationStateOptions, ver.publication_state_lookup_value_id) }}
                      </BaseBadge>
                    </td>
                    <td>{{ ver.locked_at ? `Locked ${formatDisplayDate(ver.locked_at)}` : 'Editable' }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      <!-- TAB 2: Perspectives [LINE] -->
      <div v-show="activeTab === 'perspectives'" class="tab-stack">
        <div class="detail-card table-card">
          <div class="table-card-head">
            <h2 class="section-heading">Perspectives</h2>
            <div class="stat-pill">
              <span class="stat-pill-label">Default Total</span>
              <span class="stat-pill-value tabular-nums">
                {{ defaultWeightSum.toFixed(0) }}% / {{ framework.weight_total }}%
              </span>
            </div>
          </div>

          <div v-if="!framework.uses_perspectives" class="card-pad-inner">
            <BaseAlert
              status="info"
              type="subtle"
              title="Flat KPI Mode"
              description="This framework has Use Perspectives turned off. Scorecards list objectives and KPIs without perspective groupings."
            />
          </div>

          <div v-else class="table-scroll-x">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">Perspective</th>
                  <th>Role</th>
                  <th>Order</th>
                  <th>Min Weight</th>
                  <th>Max Weight</th>
                  <th>Default Weight</th>
                  <th>Guiding Question</th>
                  <th>State</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="perspectives.length === 0">
                  <td colspan="8" class="empty-cell">No perspectives configured for this framework.</td>
                </tr>
                <tr v-for="p in perspectives" :key="p.id">
                  <td class="td-lead">
                    <div class="swatch-identity">
                      <span class="color-swatch" :style="{ backgroundColor: p.colour || DEFAULT_PERSPECTIVE_COLOUR }"></span>
                      <div class="cell-identity">
                        <span class="cell-primary">{{ p.name }}</span>
                        <span class="cell-sub tabular-nums">{{ p.code }}</span>
                      </div>
                    </div>
                  </td>
                  <td>
                    <BaseBadge :color="getPerspectiveRoleColor(p.role_lookup_value_id)">
                      {{ getOptionLabel(perspectiveRoleOptions, p.role_lookup_value_id) }}
                    </BaseBadge>
                  </td>
                  <td class="tabular-nums">{{ p.order }}</td>
                  <td class="tabular-nums">{{ p.min_weight_percent !== null ? `${p.min_weight_percent}%` : '—' }}</td>
                  <td class="tabular-nums">{{ p.max_weight_percent !== null ? `${p.max_weight_percent}%` : '—' }}</td>
                  <td class="tabular-nums">{{ p.default_weight_percent !== null ? `${p.default_weight_percent}%` : '—' }}</td>
                  <td>{{ p.description || '—' }}</td>
                  <td>
                    <BaseBadge
                        :clickable="isEditableDraft"
                        :color="p.state === 1 ? 'success' : 'gray'"
                        @click="isEditableDraft && openRecordState('Perspective', p)"
                      >
                      {{ p.state === 1 ? 'Active' : 'Inactive' }}
                    </BaseBadge>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <!-- TAB 3: Scorecard Levels [LINE] -->
      <div v-show="activeTab === 'scorecard_levels'" class="tab-stack">
        <div class="detail-card table-card">
          <div class="table-card-head">
            <h2 class="section-heading">Scorecard Levels</h2>
            <div class="stat-pill">
              <span class="stat-pill-label">Cascade Tiers</span>
              <span class="stat-pill-value tabular-nums">{{ scorecardLevels.length }}</span>
            </div>
          </div>

          <div class="table-scroll-x">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">Tier</th>
                  <th>Subject</th>
                  <th>Cascades From</th>
                  <th>Period</th>
                  <th>Planning Mode</th>
                  <th>Agreement & Counterparty</th>
                  <th>Perspectives Locked</th>
                  <th>Self-Assessment</th>
                  <th>Min / Max Obj</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="scorecardLevels.length === 0">
                  <td colspan="9" class="empty-cell">No scorecard levels configured.</td>
                </tr>
                <tr v-for="lvl in scorecardLevels" :key="lvl.id">
                  <td class="td-lead">
                    <div class="tier-indent" :style="{ paddingLeft: `${Math.max(0, lvl.order - 1) * 16}px` }">
                      <CornerDownRight v-if="lvl.parent_id" :size="14" class="tier-branch-icon" />
                      <div class="cell-identity">
                        <span class="cell-primary">{{ lvl.name }}</span>
                        <span class="cell-sub tabular-nums">{{ lvl.code }} · Order {{ lvl.order }}</span>
                      </div>
                    </div>
                  </td>
                  <td>
                    <BaseBadge color="blue">
                      {{ getOptionLabel(scorecardSubjectOptions, lvl.subject_lookup_value_id) }}
                    </BaseBadge>
                  </td>
                  <td>{{ getParentLevelName(lvl.parent_id) }}</td>
                  <td>{{ getOptionLabel(periodTypeOptions, lvl.period_type_lookup_value_id) }}</td>
                  <td>{{ getOptionLabel(planningModeOptions, lvl.planning_mode_lookup_value_id) }}</td>
                  <td>{{ getCounterpartySummary(lvl) }}</td>
                  <td><FormToggle :model-value="Boolean(lvl.perspectives_locked)" size="sm" disabled :label="lvl.perspectives_locked ? 'Yes' : 'No'" /></td>
                  <td><FormToggle :model-value="Boolean(lvl.requires_self_assessment)" size="sm" disabled :label="lvl.requires_self_assessment ? 'Yes' : 'No'" /></td>
                  <td class="tabular-nums">
                    {{ lvl.min_objectives ?? '—' }} / {{ lvl.max_objectives ?? '—' }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <!-- TAB 4: Objective Levels [LINE] -->
      <div v-show="activeTab === 'objective_levels'" class="tab-stack">
        <div class="detail-card table-card">
          <div class="table-card-head">
            <h2 class="section-heading">Objective Levels</h2>
            <div class="stat-pill">
              <span class="stat-pill-label">Tree Depths</span>
              <span class="stat-pill-value tabular-nums">{{ objectiveLevels.length }}</span>
            </div>
          </div>

          <div class="table-scroll-x">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">Tier Name</th>
                  <th>Depth</th>
                  <th>Carries Measures</th>
                  <th>Measures on Parent</th>
                  <th>Cascaded As-Is</th>
                  <th>Requires Assignment</th>
                  <th>State</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="objectiveLevels.length === 0">
                  <td colspan="7" class="empty-cell">No objective levels configured.</td>
                </tr>
                <tr v-for="ol in objectiveLevels" :key="ol.id">
                  <td class="td-lead">
                    <div class="cell-identity">
                      <span class="cell-primary">{{ ol.name }}</span>
                      <span class="cell-sub tabular-nums">{{ ol.code }}</span>
                    </div>
                  </td>
                  <td class="tabular-nums">Depth {{ ol.depth }}</td>
                  <td><FormToggle :model-value="Boolean(ol.carries_measures)" size="sm" disabled :label="ol.carries_measures ? 'Yes' : 'No'" /></td>
                  <td><FormToggle :model-value="Boolean(ol.measures_on_parent)" size="sm" disabled :label="ol.measures_on_parent ? 'Yes' : 'No'" /></td>
                  <td><FormToggle :model-value="Boolean(ol.is_cascaded)" size="sm" disabled :label="ol.is_cascaded ? 'Yes' : 'No'" /></td>
                  <td><FormToggle :model-value="Boolean(ol.requires_assignment)" size="sm" disabled :label="ol.requires_assignment ? 'Yes' : 'No'" /></td>
                  <td>
                    <BaseBadge
                        :clickable="isEditableDraft"
                        :color="ol.state === 1 ? 'success' : 'gray'"
                        @click="isEditableDraft && openRecordState('Objective Level', ol)"
                      >
                      {{ ol.state === 1 ? 'Active' : 'Inactive' }}
                    </BaseBadge>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <!-- TAB 5: Governance (Readiness, Criteria, Retention) -->
      <div v-show="activeTab === 'governance'" class="tab-stack">
        <div class="detail-card table-card">
          <div class="table-card-head">
            <h2 class="section-heading">Readiness Prerequisites</h2>
            <div class="head-actions">
              <BaseButton variant="secondary-gray" size="xs" @click="handleRunChecks">
                <RefreshCw :size="14" />
                <span>Run Checks</span>
              </BaseButton>
              <BaseButton variant="secondary-gray" size="xs" @click="router.push('/pms/readiness')">
                Manage All
              </BaseButton>
            </div>
          </div>

          <div class="table-scroll-x">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">Check</th>
                  <th>Severity</th>
                  <th>Result</th>
                  <th>Detail</th>
                  <th>Last Checked</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="readinessItems.length === 0">
                  <td colspan="5" class="empty-cell">No readiness items generated for this framework.</td>
                </tr>
                <tr v-for="item in readinessItems" :key="item.id">
                  <td class="td-lead">{{ getOptionLabel(readinessCheckOptions, item.check_lookup_value_id) }}</td>
                  <td>
                    <BaseBadge :color="item.is_blocking ? 'error' : 'warning'">
                      {{ item.is_blocking ? 'Blocking' : 'Warning' }}
                    </BaseBadge>
                  </td>
                  <td>
                    <BaseBadge
                      :color="item.is_satisfied ? 'success' : item.waived_at ? 'purple' : 'error'"
                    >
                      {{ item.is_satisfied ? 'Satisfied' : item.waived_at ? 'Waived' : 'Unsatisfied' }}
                    </BaseBadge>
                  </td>
                  <td>{{ item.waiver_reason || item.detail || '—' }}</td>
                  <td class="tabular-nums">
                    {{ item.last_checked_at ? formatDisplayDate(item.last_checked_at) : 'Never' }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="detail-card table-card">
          <div class="table-card-head">
            <h2 class="section-heading">Initiative Ranking Criteria</h2>
            <BaseButton variant="secondary-gray" size="xs" @click="router.push('/pms/initiative-criteria')">
              Manage Criteria
            </BaseButton>
          </div>
          <div class="table-scroll-x">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">Criterion</th>
                  <th>Weight</th>
                  <th>Max Points</th>
                  <th>Scope</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="c in linkedCriteria" :key="c.id">
                  <td class="td-lead">
                    <div class="cell-identity">
                      <span class="cell-primary">{{ c.name }}</span>
                      <span class="cell-sub tabular-nums">{{ c.code }}</span>
                    </div>
                  </td>
                  <td class="tabular-nums">{{ c.weight_percent }}%</td>
                  <td class="tabular-nums">{{ c.max_points }}</td>
                  <td>{{ c.performance_framework_id ? framework.code : 'Any Framework' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="detail-card table-card">
          <div class="table-card-head">
            <h2 class="section-heading">Record Retention Rules</h2>
            <BaseButton variant="secondary-gray" size="xs" @click="router.push('/pms/retention-rules')">
              Manage Retention
            </BaseButton>
          </div>
          <div class="table-scroll-x">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">Record Class</th>
                  <th>Retention</th>
                  <th>Disposal</th>
                  <th>Policy Summary</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="r in linkedRetentionRules" :key="r.id">
                  <td class="td-lead">
                    <div class="cell-identity">
                      <span class="cell-primary">{{ r.name }}</span>
                      <span class="cell-sub tabular-nums">{{ r.record_class }}</span>
                    </div>
                  </td>
                  <td class="tabular-nums">{{ r.retention_years }} years</td>
                  <td>
                    <BaseBadge :color="getDisposalColor(r.disposal_action_lookup_value_id)">
                      {{ r.disposal_action_lookup_value_id }}
                    </BaseBadge>
                  </td>
                  <td>{{ formatRetentionPolicySentence(r) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.detail-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  width: 100%;
}

.top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.top-bar-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.hero-card {
  background: var(--alias-color-background-surface-elevated);
  border: 1px solid var(--alias-color-border-subtle);
  border-radius: var(--alias-radius-2xl, 16px);
  padding: 20px 24px 0 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.hero-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.hero-title {
  margin: 0;
  font-size: var(--qmt-font-size-xl, 18px);
  font-weight: 600;
  color: var(--alias-color-text-secondary);
}

.hero-meta {
  margin-top: 4px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary);
}

.lock-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  border-radius: 8px;
  background: var(--alias-color-background-warning-surface);
  color: var(--alias-color-text-warning);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
}

.inline-link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border: none;
  background: transparent;
  padding: 0;
  color: var(--alias-color-text-brand-primary);
  font-size: inherit;
  font-weight: 500;
  cursor: pointer;
}

.inline-link:hover {
  text-decoration: underline;
}

.metrics-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}

.hero-tabs-flush {
  margin: 0 -24px;
  padding: 0 24px;
  border-top: 1px solid var(--alias-color-border-subtle);
}

.tab-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.detail-card {
  background: var(--alias-color-background-surface-elevated);
  border: 1px solid var(--alias-color-border-subtle);
  border-radius: var(--alias-radius-2xl, 16px);
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.table-card {
  padding: 0;
  gap: 0;
  overflow: hidden;
}

.table-card-head {
  padding: 18px 24px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.head-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.card-pad-inner {
  padding: 0 24px 24px;
}

.section-heading {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary);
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
  color: var(--alias-color-text-tertiary);
}

.kv-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary);
}

.narrative-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-top: 12px;
  border-top: 1px solid var(--alias-color-border-subtle);
}

.narrative-text {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary);
  line-height: 20px;
}

.flags-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.flag-chip {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border: 1px solid var(--alias-color-border-subtle);
  border-radius: 10px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary);
}

.flag-on {
  color: var(--alias-color-icon-success);
  flex-shrink: 0;
}

.flag-off {
  color: var(--alias-color-icon-tertiary);
  flex-shrink: 0;
}

.diff-wrap {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.stat-pill {
  background: var(--alias-color-background-surface-elevated);
  border: 1px solid var(--alias-color-border-subtle);
  border-radius: 8px;
  padding: 6px 12px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.stat-pill-label {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary);
}

.stat-pill-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary);
}

.erp-table {
  width: 100%;
  border-collapse: collapse;
}

.erp-table th {
  background: var(--alias-color-background-primary);
  color: var(--alias-color-text-secondary);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  line-height: 16px;
  text-align: left;
  padding: 7px 14px;
  border-bottom: 1px solid var(--alias-color-border-subtle);
  white-space: nowrap;
}

.erp-table td {
  color: var(--alias-color-text-secondary);
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 18px;
  padding: 7px 14px;
  border-bottom: 1px solid var(--alias-color-border-subtle);
  text-align: left;
  vertical-align: middle;
}

.erp-table tbody tr:last-child td {
  border-bottom: none;
}

.th-lead,
.td-lead {
  padding-left: 24px !important;
}

.swatch-identity,
.tier-indent {
  display: flex;
  align-items: center;
  gap: 10px;
}

.color-swatch {
  width: 10px;
  height: 28px;
  border-radius: 4px;
  flex-shrink: 0;
}

.tier-branch-icon {
  color: var(--alias-color-icon-tertiary);
  flex-shrink: 0;
}

.cell-identity {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.cell-primary {
  font-weight: 500;
  color: var(--alias-color-text-secondary);
}

.cell-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary);
}

.empty-cell,
.empty-note {
  text-align: center !important;
  padding: 28px 16px !important;
  color: var(--alias-color-text-tertiary) !important;
  margin: 0;
}

.clickable-row {
  cursor: pointer;
}

.clickable-row:hover {
  background: var(--alias-color-background-hover);
}

.dropdown-section {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.dropdown-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 10px;
  border: none;
  background: transparent;
  border-radius: var(--qmt-dropdown-item-radius, 8px);
  color: var(--alias-color-text-secondary);
  font-size: var(--qmt-font-size-sm, 13px);
  cursor: pointer;
  text-align: left;
}

.dropdown-item:hover {
  background: var(--alias-color-background-hover);
}

@media (max-width: 1024px) {
  .metrics-grid,
  .kv-grid-3,
  .flags-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .metrics-grid,
  .kv-grid-3,
  .flags-grid {
    grid-template-columns: 1fr;
  }
}
</style>
