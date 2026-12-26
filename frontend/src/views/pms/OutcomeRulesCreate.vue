<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Edit2, Lock, MoreVertical, ExternalLink } from 'lucide-vue-next';
import AppBreadcrumb, {
  type BreadcrumbItem
} from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseBadge, { type BadgeColor } from '../../components/common/ui/BaseBadge.vue';
import BaseDropdownMenu, {
  type DropdownMenuItem
} from '../../components/common/overlays/BaseDropdownMenu.vue';
import BaseTooltip from '../../components/common/ui/BaseTooltip.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import OutcomeRulesTab from './OutcomeRulesTab.vue';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import {
  performanceFrameworksStore,
  getFrameworkTypeLabel,
  getFrameworkScopeLabel,
  isFrameworkVersionLocked
} from './performanceFrameworkData';
import {
  consequenceRulesStore,
  topPerformerRulesStore,
  appealStageRulesStore,
  getFrameworkConsequenceRules,
  getFrameworkTopPerformerRules,
  getFrameworkAppealStageRules,
  hasOutcomeRuleConfiguration,
  registerOutcomeRuleConfiguration,
  nextConsequenceRuleId,
  nextTopPerformerRuleId,
  nextAppealStageRuleId,
  createDefaultConsequenceDraftRow,
  createDefaultTopPerformerDraftRow,
  createDefaultAppealStageDraftRow,
  isConsequenceDraftBlank,
  isTopPerformerDraftBlank,
  isAppealStageDraftBlank,
  type ConsequenceRuleDraftRow,
  type TopPerformerRuleDraftRow,
  type AppealStageRuleDraftRow,
  type ConsequenceType,
  type TopPerformerScope,
  type RankingBasis,
  type EvaluatorSource,
  type AppealStage,
  type AppealFilingClock,
  type PerformancePeriodType
} from './outcomeRulesData';
import { fieldProblems, focusProblemTarget, useProblemChecklist, type ChecklistProblem } from '../../composables/useProblemChecklist';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const routeFrameworkId = computed(() =>
  route.params.id ? Number(route.params.id) : null
);
const isViewMode = computed(() => route.name === 'pmsOutcomeRulesDetail');
const isEditMode = computed(() => route.name === 'pmsOutcomeRulesEdit');
const isCreateMode = computed(() => !isViewMode.value && !isEditMode.value);

const selectedFrameworkId = ref<string>(
  routeFrameworkId.value ? String(routeFrameworkId.value) : ''
);
const frameworkError = ref('');

const selectedFramework = computed(() => {
  const num = Number(selectedFrameworkId.value);
  if (!Number.isFinite(num) || num <= 0) return null;
  return performanceFrameworksStore.value.find((f) => f.id === num) ?? null;
});

const isLockedFramework = computed(() =>
  isFrameworkVersionLocked(selectedFramework.value)
);

const isAlreadyConfiguredOnCreate = computed(
  () =>
    isCreateMode.value &&
    selectedFramework.value !== null &&
    !isLockedFramework.value &&
    hasOutcomeRuleConfiguration(selectedFramework.value.id)
);

const isReadOnlyWorkspace = computed(
  () =>
    isViewMode.value ||
    isLockedFramework.value ||
    isAlreadyConfiguredOnCreate.value
);

const isSaved = ref(false);
const isHydrating = ref(false);
const hasAttemptedSave = ref(false);

const sectionsRef = ref<InstanceType<typeof OutcomeRulesTab> | null>(null);

const consequenceRows = ref<ConsequenceRuleDraftRow[]>([]);
const topPerformerRows = ref<TopPerformerRuleDraftRow[]>([]);
const appealRows = ref<AppealStageRuleDraftRow[]>([]);

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  isHydrating,
  captureState: () => ({
    selectedFrameworkId: selectedFrameworkId.value,
    consequenceRows: consequenceRows.value.map((r) => ({ ...r })),
    topPerformerRows: topPerformerRows.value.map((r) => ({ ...r })),
    appealRows: appealRows.value.map((r) => ({ ...r }))
  }),
  restoreState: (snap) => {
    selectedFrameworkId.value = snap.selectedFrameworkId;
    consequenceRows.value = snap.consequenceRows.map((r) => ({ ...r }));
    topPerformerRows.value = snap.topPerformerRows.map((r) => ({ ...r }));
    appealRows.value = snap.appealRows.map((r) => ({ ...r }));
  },
  onAfterUndo: () => {
    hasAttemptedSave.value = false;
    clearProblems();
    frameworkError.value = '';
  }
});

function hydrateFromFramework(fwId: number | null) {
  isHydrating.value = true;
  hasAttemptedSave.value = false;
  frameworkError.value = '';

  if (!fwId || isCreateMode.value) {
    consequenceRows.value = [];
    topPerformerRows.value = [];
    appealRows.value = [];
    isSaved.value = false;
    setTimeout(() => {
      isHydrating.value = false;
    }, 0);
    return;
  }

  selectedFrameworkId.value = String(fwId);
  const fw = performanceFrameworksStore.value.find((f) => f.id === fwId) ?? null;
  const readOnly = isViewMode.value || isFrameworkVersionLocked(fw);

  const existingCons = getFrameworkConsequenceRules(fwId);
  consequenceRows.value =
    existingCons.length > 0
      ? existingCons.map((c) => ({
          id: c.id,
          uuid: c.uuid,
          code: c.code,
          name: c.name,
          rating_level_id: String(c.rating_level_id),
          consecutive_count: c.consecutive_count,
          requires_prior_capacity_building: c.requires_prior_capacity_building,
          consequence_type_lookup_value_id: c.consequence_type_lookup_value_id,
          description: c.description ?? '',
          is_automatic: c.is_automatic,
          state: c.state,
          rule_preview: '—',
          auto_note: ''
        }))
      : readOnly
        ? []
        : [];

  const existingTop = getFrameworkTopPerformerRules(fwId);
  topPerformerRows.value =
    existingTop.length > 0
      ? existingTop.map((t) => ({
          id: t.id,
          uuid: t.uuid,
          code: t.code,
          name: t.name,
          period_type_lookup_value_id: t.period_type_lookup_value_id,
          scope_lookup_value_id: t.scope_lookup_value_id,
          ranking_basis_lookup_value_id: t.ranking_basis_lookup_value_id,
          winners_per_scope: t.winners_per_scope !== null ? t.winners_per_scope : '',
          min_rating_level_id:
            t.min_rating_level_id !== null ? String(t.min_rating_level_id) : '',
          nominator_source_lookup_value_id: t.nominator_source_lookup_value_id ?? '',
          consequence_type_lookup_value_id: t.consequence_type_lookup_value_id ?? '',
          order: t.order,
          state: t.state,
          selection_summary: '—'
        }))
      : readOnly
        ? []
        : [];

  const existingAppeals = getFrameworkAppealStageRules(fwId);
  appealRows.value =
    existingAppeals.length > 0
      ? existingAppeals.map((a) => ({
          id: a.id,
          uuid: a.uuid,
          stage_lookup_value_id: a.stage_lookup_value_id,
          order: a.order,
          filing_due_days: a.filing_due_days !== null ? a.filing_due_days : '',
          filing_clock_lookup_value_id: a.filing_clock_lookup_value_id ?? '',
          decision_due_days: a.decision_due_days !== null ? a.decision_due_days : '',
          legal_basis: a.legal_basis ?? '',
          state: a.state,
          clock_and_step_summary: 'Subject signature'
        }))
      : readOnly
        ? []
        : [];

  isSaved.value = true;
  if (isEditMode.value) {
    captureBaseline();
  }
  setTimeout(() => {
    isHydrating.value = false;
  }, 0);
}

watch(
  () => [route.name, routeFrameworkId.value],
  () => {
    hydrateFromFramework(routeFrameworkId.value);
  },
  { immediate: true }
);

// Clear trigger-band selections if the user switches frameworks during Create
watch(selectedFrameworkId, (nextVal, prevVal) => {
  frameworkError.value = '';
  if (!isCreateMode.value || isHydrating.value || nextVal === prevVal) return;
  for (const row of consequenceRows.value) {
    row.rating_level_id = '';
  }
  for (const row of topPerformerRows.value) {
    row.min_rating_level_id = '';
  }
  isSaved.value = false;
});

watch(
  [consequenceRows, topPerformerRows, appealRows],
  () => {
    if (isHydrating.value || isReadOnlyWorkspace.value) return;
    isSaved.value = false;
  },
  { deep: true }
);

const frameworkPickerOptions = computed(() =>
  performanceFrameworksStore.value
    .filter((f) => f.state === 'active')
    .map((f) => {
      const locked = isFrameworkVersionLocked(f);
      const configured = hasOutcomeRuleConfiguration(f.id);
      const suffix = locked
        ? ' · Locked'
        : configured
          ? ' · Configured'
          : '';
      return {
        value: String(f.id),
        label: `${f.name} (${f.code} · v${f.version})${suffix}`
      };
    })
);

const versionBadgeLabel = computed(() => {
  const fw = selectedFramework.value;
  if (!fw) return 'Draft';
  if (isFrameworkVersionLocked(fw)) return 'Locked';
  return fw.publication_state_lookup_value_id === 'draft' ? 'Draft' : 'Active';
});

const versionBadgeColor = computed<BadgeColor>(() => {
  const fw = selectedFramework.value;
  if (!fw) return 'warning';
  if (isFrameworkVersionLocked(fw)) return 'blue';
  return fw.publication_state_lookup_value_id === 'draft' ? 'warning' : 'success';
});

const breadcrumbItems = computed<BreadcrumbItem[]>(() => {
  if (isViewMode.value && selectedFramework.value) {
    return [
      { label: 'Outcome Rules', to: '/pms/outcome-rules' },
      { label: `${selectedFramework.value.name} (v${selectedFramework.value.version})` }
    ];
  }
  if (isEditMode.value && selectedFramework.value) {
    return [
      { label: 'Outcome Rules', to: '/pms/outcome-rules' },
      {
        label: `${selectedFramework.value.name} (v${selectedFramework.value.version})`,
        to: `/pms/outcome-rules/${selectedFramework.value.id}`
      },
      { label: 'Edit Outcome Rules' }
    ];
  }
  return [
    { label: 'Outcome Rules', to: '/pms/outcome-rules' },
    { label: 'Create Outcome Rules' }
  ];
});

const viewMenuItems = computed<DropdownMenuItem[]>(() => {
  if (!isViewMode.value || !selectedFramework.value || isLockedFramework.value) {
    return [];
  }
  return [
    {
      key: 'edit',
      label: 'Edit Outcome Rules',
      icon: Edit2,
      onClick: () => router.push(`/pms/outcome-rules/${selectedFramework.value!.id}/edit`)
    }
  ];
});

function clearForm() {
  if (isReadOnlyWorkspace.value) return;
  clearProblems();
  if (isCreateMode.value) {
    selectedFrameworkId.value = '';
  }
  consequenceRows.value = [];
  topPerformerRows.value = [];
  appealRows.value = [];
  hasAttemptedSave.value = false;
  frameworkError.value = '';
  isSaved.value = false;
}

const filledConsequences = computed(() =>
  consequenceRows.value.filter((r) => !isConsequenceDraftBlank(r))
);
const filledTopPerformers = computed(() =>
  topPerformerRows.value.filter((r) => !isTopPerformerDraftBlank(r))
);
const filledAppeals = computed(() =>
  appealRows.value.filter((r) => !isAppealStageDraftBlank(r))
);

const outcomeSections = { consequences: 1, topPerformers: 2, appeals: 3 } as const;
const outcomeSectionNames = {
  consequences: 'Consequences',
  topPerformers: 'Top Performers',
  appeals: 'Appeal Ladder'
} as const;

/** One problem per bad row; the three tables share one component, so each is found by its place in it. */
function outcomeRowProblem(
  section: keyof typeof outcomeSections,
  id: number,
  index: number,
  missing: Array<[value: unknown, key: string, label: string]>,
  broken: Array<[isBroken: boolean, key: string, text: string]>
): ChecklistProblem[] {
  const empty = missing.filter(([value]) => String(value ?? '').trim() === '');
  const rules = broken.filter(([isBroken]) => isBroken);
  if (empty.length === 0 && rules.length === 0) return [];
  const labels = empty.map(([, , label]) => label).join(', ').replace(/, ([^,]+)$/, ' and $1');
  const parts = [...(labels ? [`fill in ${labels}`] : []), ...rules.map(([, , text]) => text)];
  const key = empty.length > 0 ? empty[0][1] : rules[0][1];
  const card = `[data-problem="outcome-rules"] > .subtable-card:nth-of-type(${outcomeSections[section]})`;
  return [
    {
      id: `${section}-${id}`,
      text: `${outcomeSectionNames[section]} line ${index + 1}: ${parts.join('; ')}.`,
      go: () =>
        focusProblemTarget(
          `${card} [data-cell-row="${index}"][data-cell-key="${key}"]`,
          `${card} tr[data-row-index="${index}"]`,
          card
        )
    }
  ];
}

/** Blank is allowed; anything else must be a whole number of 1 or more. */
function isBadCount(value: unknown): boolean {
  const raw = String(value ?? '').trim();
  return raw !== '' && (!Number.isInteger(Number(raw)) || Number(raw) < 1);
}

function isRepeated(value: unknown, all: unknown[]): boolean {
  const clean = (v: unknown) => String(v ?? '').trim().toUpperCase();
  return clean(value) !== '' && all.filter((v) => clean(v) === clean(value)).length > 1;
}

/** Reads the form only, so the checklist can run it on every edit. */
function collectProblems(): ChecklistProblem[] {
  const problems = selectedFramework.value
    ? []
    : fieldProblems({ framework: 'Select a performance framework.' });

  if (
    filledConsequences.value.length === 0 &&
    filledTopPerformers.value.length === 0 &&
    filledAppeals.value.length === 0
  ) {
    problems.push({
      id: 'outcome-rules',
      text: 'Add at least one consequence, top performer rule or appeal stage.',
      go: () => focusProblemTarget('[data-problem="outcome-rules"]')
    });
    return problems;
  }

  const wholeNumber = 'must be a whole number of 1 or more';
  const consequenceCodes = filledConsequences.value.map((r) => r.code);
  const topCodes = filledTopPerformers.value.map((r) => r.code);
  const stages = filledAppeals.value.map((r) => r.stage_lookup_value_id);

  consequenceRows.value.forEach((r, idx) => {
    if (isConsequenceDraftBlank(r)) return;
    problems.push(
      ...outcomeRowProblem(
        'consequences',
        r.id,
        idx,
        [
          [r.code, 'code', 'Code'],
          [r.rating_level_id, 'rating_level_id', 'Trigger Band'],
          [r.consecutive_count, 'consecutive_count', 'In a Row'],
          [r.consequence_type_lookup_value_id, 'consequence_type_lookup_value_id', 'Consequence']
        ],
        [
          [isRepeated(r.code, consequenceCodes), 'code', 'the code is already used'],
          [isBadCount(r.consecutive_count), 'consecutive_count', `In a Row ${wholeNumber}`]
        ]
      )
    );
  });

  topPerformerRows.value.forEach((r, idx) => {
    if (isTopPerformerDraftBlank(r)) return;
    problems.push(
      ...outcomeRowProblem(
        'topPerformers',
        r.id,
        idx,
        [
          [r.code, 'code', 'Code'],
          [r.name, 'name', 'Name'],
          [r.period_type_lookup_value_id, 'period_type_lookup_value_id', 'Period'],
          [r.scope_lookup_value_id, 'scope_lookup_value_id', 'Scope'],
          [r.ranking_basis_lookup_value_id, 'ranking_basis_lookup_value_id', 'Ranking Basis']
        ],
        [
          [isRepeated(r.code, topCodes), 'code', 'the code is already used'],
          [isBadCount(r.winners_per_scope), 'winners_per_scope', `Winners ${wholeNumber}`],
          [isBadCount(r.order), 'order', `Order ${wholeNumber}`]
        ]
      )
    );
  });

  appealRows.value.forEach((r, idx) => {
    if (isAppealStageDraftBlank(r)) return;
    problems.push(
      ...outcomeRowProblem(
        'appeals',
        r.id,
        idx,
        [[r.stage_lookup_value_id, 'stage_lookup_value_id', 'Stage']],
        [
          [
            isRepeated(r.stage_lookup_value_id, stages),
            'stage_lookup_value_id',
            'this stage is already in the ladder'
          ],
          [isBadCount(r.order), 'order', `Order ${wholeNumber}`],
          [isBadCount(r.filing_due_days), 'filing_due_days', `Filing Days ${wholeNumber}`],
          [isBadCount(r.decision_due_days), 'decision_due_days', `Decision Days ${wholeNumber}`]
        ]
      )
    );
  });

  return problems;
}

const {
  items: problemItems,
  isOpen: hasProblems,
  check: checkProblems,
  clear: clearProblems,
  goTo: goToProblem
} = useProblemChecklist(() => collectProblems());

function handleSave() {
  hasAttemptedSave.value = true;
  frameworkError.value = selectedFramework.value ? '' : 'Performance framework is required.';

  if (isLockedFramework.value) {
    toast.error('Locked framework versions cannot be modified.');
    return;
  }

  if (isAlreadyConfiguredOnCreate.value) {
    toast.error('This framework already has outcome rules. Open Edit instead.');
    return;
  }

  if (!checkProblems() || !selectedFramework.value) return;

  const filledCons = filledConsequences.value;
  const filledTop = filledTopPerformers.value;
  const filledApp = filledAppeals.value;

  const fwId = selectedFramework.value.id;

  // Persist Section 1: Consequences
  consequenceRulesStore.value = consequenceRulesStore.value.filter(
    (c) => c.performance_framework_id !== fwId
  );
  let nextConsId = nextConsequenceRuleId();
  for (const row of filledCons) {
    const resolvedName =
      sectionsRef.value?.resolveConsequenceDefaultName(row) ||
      String(row.name || row.code).trim();
    consequenceRulesStore.value.push({
      id: nextConsId,
      uuid: row.uuid || `pcr-${fwId}-${nextConsId}`,
      performance_framework_id: fwId,
      code: String(row.code).trim().toUpperCase(),
      name: resolvedName,
      rating_level_id: Number(row.rating_level_id),
      consecutive_count: Number(row.consecutive_count),
      requires_prior_capacity_building: Boolean(row.requires_prior_capacity_building),
      consequence_type_lookup_value_id: row.consequence_type_lookup_value_id as ConsequenceType,
      description: String(row.description ?? '').trim() || null,
      is_automatic: Boolean(row.is_automatic),
      state: row.state || 'active'
    });
    nextConsId += 1;
  }

  // Persist Section 2: Top Performers
  topPerformerRulesStore.value = topPerformerRulesStore.value.filter(
    (t) => t.performance_framework_id !== fwId
  );
  let nextTopId = nextTopPerformerRuleId();
  filledTop.forEach((row, idx) => {
    const rawWin = String(row.winners_per_scope ?? '').trim();
    const rawOrd = String(row.order ?? '').trim();
    topPerformerRulesStore.value.push({
      id: nextTopId,
      uuid: row.uuid || `tpr-${fwId}-${nextTopId}`,
      performance_framework_id: fwId,
      code: String(row.code).trim().toUpperCase(),
      name: String(row.name).trim(),
      period_type_lookup_value_id: row.period_type_lookup_value_id as PerformancePeriodType,
      scope_lookup_value_id: row.scope_lookup_value_id as TopPerformerScope,
      ranking_basis_lookup_value_id: row.ranking_basis_lookup_value_id as RankingBasis,
      winners_per_scope: rawWin === '' ? null : Number(rawWin),
      min_rating_level_id: row.min_rating_level_id ? Number(row.min_rating_level_id) : null,
      nominator_source_lookup_value_id: row.nominator_source_lookup_value_id
        ? (row.nominator_source_lookup_value_id as EvaluatorSource)
        : null,
      consequence_type_lookup_value_id: row.consequence_type_lookup_value_id
        ? (row.consequence_type_lookup_value_id as ConsequenceType)
        : null,
      order: rawOrd !== '' && Number.isInteger(Number(rawOrd)) ? Number(rawOrd) : idx + 1,
      state: row.state || 'active'
    });
    nextTopId += 1;
  });

  // Persist Section 3: Appeal Ladder (sorted ascending by `order`)
  appealStageRulesStore.value = appealStageRulesStore.value.filter(
    (a) => a.performance_framework_id !== fwId
  );
  let nextAppId = nextAppealStageRuleId();
  const sortedAppeals = filledApp
    .map((row, idx) => {
      const rawOrd = String(row.order ?? '').trim();
      const ord = rawOrd !== '' && Number.isInteger(Number(rawOrd)) ? Number(rawOrd) : idx + 1;
      return { row, ord };
    })
    .sort((a, b) => a.ord - b.ord);

  for (const { row, ord } of sortedAppeals) {
    const rawF = String(row.filing_due_days ?? '').trim();
    const rawD = String(row.decision_due_days ?? '').trim();
    appealStageRulesStore.value.push({
      id: nextAppId,
      uuid: row.uuid || `asr-${fwId}-${nextAppId}`,
      performance_framework_id: fwId,
      stage_lookup_value_id: row.stage_lookup_value_id as AppealStage,
      order: ord,
      filing_due_days: rawF === '' ? null : Number(rawF),
      filing_clock_lookup_value_id: row.filing_clock_lookup_value_id
        ? (row.filing_clock_lookup_value_id as AppealFilingClock)
        : null,
      decision_due_days: rawD === '' ? null : Number(rawD),
      legal_basis: String(row.legal_basis ?? '').trim() || null,
      state: row.state || 'active'
    });
    nextAppId += 1;
  }

  registerOutcomeRuleConfiguration(fwId);
  isSaved.value = true;
  toast.success(
    isEditMode.value ? 'Outcome rules updated.' : 'Outcome rules created.'
  );
  router.push('/pms/outcome-rules');
}
</script>

<template>
  <div class="outcome-workspace-page">
    <div class="workspace-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <BaseBadge v-if="isLockedFramework" color="blue" size="sm">
            <template #icon-left><Lock :size="12" /></template>
            Locked
          </BaseBadge>
          <BaseBadge v-else-if="isViewMode && selectedFramework" :color="versionBadgeColor" size="sm">
            {{ versionBadgeLabel }}
          </BaseBadge>
          <SaveStateBadge v-else :isSaved="isSaved" :isDraft="false" />
        </template>
      </AppBreadcrumb>

      <div class="top-bar-actions">
        <BaseDropdownMenu
          v-if="isViewMode && viewMenuItems.length > 0"
          :items="viewMenuItems"
          align="right"
          minWidth="190px"
        >
          <template #trigger="{ toggle }">
            <AppButton
              variant="secondary-gray"
              size="md"
              :iconOnly="true"
              aria-label="Outcome rules actions"
              @click="toggle"
            >
              <MoreVertical :size="16" />
            </AppButton>
          </template>
        </BaseDropdownMenu>
        <template v-else-if="!isViewMode">
          <FormClearUndoButton
            v-if="!isReadOnlyWorkspace"
            :is-undo="canUndo"
            size="md"
            @clear="clearForm"
            @undo="undoChanges"
          />
          <BaseTooltip
            v-if="isLockedFramework"
            text="Locked framework version — issue a new version to modify outcome rules."
            placement="bottom"
          >
            <span>
              <AppButton variant="primary" size="md" disabled>
                Save
              </AppButton>
            </span>
          </BaseTooltip>
          <AppButton
            v-else
            variant="primary"
            size="md"
            :disabled="isAlreadyConfiguredOnCreate"
            @click="handleSave"
          >
            Save
          </AppButton>
        </template>
      </div>
    </div>

    <ProblemChecklist
      v-if="hasProblems"
      :items="problemItems"
      action-label="Save"
      @select="goToProblem"
      @action="handleSave"
      @close="clearProblems"
    />

    <!-- Missing Framework Guard on Invalid `:id` -->
    <section
      v-if="!isCreateMode && !selectedFramework"
      class="header-card"
    >
      <BaseAlert
        type="subtle"
        status="warning"
        title="Framework Configuration Not Found"
        description="The requested performance framework version could not be found."
      />
    </section>

    <template v-else>
      <!-- Compact Header / Framework Selector Card -->
      <section class="header-card">
        <div v-if="isCreateMode" class="form-grid-3">
          <FormSelect
            v-model="selectedFrameworkId"
            label="Performance Framework"
            placeholder="Select Framework"
            :options="frameworkPickerOptions"
            required
            :error="frameworkError"
            data-problem="framework"
            :teleport="true"
          />
          <FormInput
            :model-value="selectedFramework ? getFrameworkTypeLabel(selectedFramework.framework_type_lookup_value_id) : ''"
            label="Framework Type"
            placeholder=""
            disabled
          />
          <FormInput
            :model-value="selectedFramework ? getFrameworkScopeLabel(selectedFramework.entity_id) : ''"
            label="Scope"
            placeholder=""
            disabled
          />
        </div>

        <div v-else-if="selectedFramework" class="kv-grid-4">
          <div class="kv-item">
            <span class="kv-label">Framework</span>
            <span class="kv-value kv-strong">{{ selectedFramework.name }}</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Code &amp; Version</span>
            <span class="kv-value tabular-nums">
              {{ selectedFramework.code }} · v{{ selectedFramework.version }}
            </span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Type</span>
            <span class="kv-value">
              {{ getFrameworkTypeLabel(selectedFramework.framework_type_lookup_value_id) }}
            </span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Version Status</span>
            <BaseBadge :color="versionBadgeColor" size="sm">
              <template v-if="isLockedFramework" #icon-left><Lock :size="12" /></template>
              {{ versionBadgeLabel }}
            </BaseBadge>
          </div>
        </div>

        <BaseAlert
          v-if="isCreateMode && selectedFramework && isLockedFramework"
          type="subtle"
          status="warning"
          :title="`${selectedFramework.code} v${selectedFramework.version} Is Locked`"
          description="Period scorecards already exist on this framework version. Choose an editable framework version or view the locked configuration in read-only mode."
        >
          <template #button>
            <AppButton
              variant="secondary-gray"
              size="md"
              @click="router.push(`/pms/outcome-rules/${selectedFramework.id}`)"
            >
              View Locked Rules
              <template #icon-right><ExternalLink :size="14" /></template>
            </AppButton>
          </template>
        </BaseAlert>

        <BaseAlert
          v-else-if="isAlreadyConfiguredOnCreate && selectedFramework"
          type="subtle"
          status="info"
          title="Outcome Rules Already Configured"
          :description="`${selectedFramework.name} (v${selectedFramework.version}) already has an outcome-rule configuration. Open Edit to update its rules.`"
        >
          <template #button>
            <AppButton
              variant="secondary-gray"
              size="md"
              @click="router.push(`/pms/outcome-rules/${selectedFramework.id}/edit`)"
            >
              Edit Outcome Rules
              <template #icon-right><ExternalLink :size="14" /></template>
            </AppButton>
          </template>
        </BaseAlert>

        <BaseAlert
          v-else-if="!isCreateMode && selectedFramework && isLockedFramework"
          type="subtle"
          status="info"
          :title="`${selectedFramework.code} v${selectedFramework.version} Locked by Period Scorecards`"
          description="Outcome rules on a locked framework version are read-only to preserve historical evaluations. Issue a new framework version in Performance Frameworks to modify consequences, top performers, or appeal stages."
        />
      </section>

      <!-- All 3 Stacked `<DynamicSubTable />` Sections (Zero Tabs, Zero Sub-Tabs) -->
      <OutcomeRulesTab
        ref="sectionsRef"
        data-problem="outcome-rules"
        v-model:consequences="consequenceRows"
        v-model:top-performers="topPerformerRows"
        v-model:appeals="appealRows"
        :framework-id="selectedFramework?.id ?? null"
        :locked="isLockedFramework"
        :read-only="isReadOnlyWorkspace"
        :has-attempted-save="hasAttemptedSave"
      />
    </template>
  </div>
</template>

<style scoped>
.outcome-workspace-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  font-family: var(--qmt-font-family-sans);
}

.workspace-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.top-bar-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.header-card {
  display: flex;
  flex-direction: column;
  gap: 18px;
  background-color: var(--alias-color-background-surface-elevated);
  border: 1px solid var(--alias-color-border-subtle);
  border-radius: var(--alias-radius-2xl);
  padding: 24px;
}

.form-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20px;
  align-items: start;
}

.kv-grid-4 {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}

.kv-item {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
}

.kv-label {
  font-size: var(--qmt-font-size-xs);
  font-weight: 500;
  color: var(--alias-color-text-tertiary);
}

.kv-value {
  font-size: var(--qmt-font-size-sm);
  font-weight: 400;
  color: var(--alias-color-text-secondary);
}

.kv-strong {
  font-weight: 600;
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

@media (max-width: 960px) {
  .form-grid-3,
  .kv-grid-4 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .form-grid-3,
  .kv-grid-4 {
    grid-template-columns: 1fr;
  }
}
</style>

