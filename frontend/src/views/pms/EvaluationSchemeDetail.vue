<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  Download,
  Edit2,
  FileDown,
  Layers,
  Lock,
  MoreVertical,
  Plus,
  Power,
  Printer,
  Sliders,
  Trash2
} from 'lucide-vue-next';
import AppBreadcrumb, {
  type BreadcrumbItem
} from '../../components/common/navigation/AppBreadcrumb.vue';
import ActivityLogSection from '../../components/common/ui/ActivityLogSection.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseDropdownMenu, {
  type DropdownMenuItem
} from '../../components/common/overlays/BaseDropdownMenu.vue';
import BaseTooltip from '../../components/common/ui/BaseTooltip.vue';
import FormToggle from '../../components/common/forms/FormToggle.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import HierarchyLeadCell from '../../components/common/tables/HierarchyLeadCell.vue';
import { hasChildHierarchyRows } from '../../components/common/tables/hierarchyRows';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import { useToast } from '../../composables/useToast';
import {
  evaluationSchemesStore,
  evaluationSchemeComponentsStore,
  evaluationComponentTypeOptions,
  evaluatorSourceOptions,
  componentMissingRuleOptions,
  componentTypeRequiresCriteriaSet,
  evaluatorSourceUsesHumanRaters,
  evaluatorSourceAllowsAnonymity,
  getCompatibleCriteriaSetOptions,
  getEvaluationSubjectLabel,
  getEvaluationSubjectBadgeColor,
  getSchemeFrameworkDisplay,
  getSchemeFrameworkScoreMax,
  getSchemePeriodDisplay,
  getSchemeRatingLevelSetDisplay,
  getSchemeScopeLabel,
  getShareStatusLabel,
  getShareStatusBadgeColor,
  isEvaluationSchemeLocked,
  getCriteriaSetCodeById,
  getSchemeComponentsOrdered,
  getSchemeWeightStats,
  formatComponentDisplayLabel,
  getMissingRuleLabel,
  computeSavedComponentEffectiveShare,
  nextEvaluationSchemeComponentId,
  type ComponentMissingRule,
  type EvaluationComponentType,
  type EvaluationSchemeComponentRecord,
  type EvaluatorSource
} from './evaluationSchemeData';
import {
  getEvaluationSchemeReferenceSummary,
  getSchemeComponentReferenceSummary
} from './pmsReferenceGuards';
import {
  getPmsRecordActivityLogs,
  recordPmsActivityChange,
  removePmsRecordActivityLogs
} from './pmsActivityLogData';
import {
  triggerDossierCsvExport,
  triggerDossierDownload,
  triggerDossierPrint,
  type DossierExportSpec
} from './pmsDossierExport';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();
const { confirmDelete, confirmDeactivate, confirmActivate } = useConfirmDelete();

const schemeId = computed(() => Number(route.params.id));
const scheme = computed(
  () => evaluationSchemesStore.value.find((s) => s.id === schemeId.value) ?? null
);

const isLocked = computed(() => isEvaluationSchemeLocked(scheme.value));

const activityLogs = computed(() =>
  getPmsRecordActivityLogs('evaluation_scheme', scheme.value?.id)
);

watch(schemeId, () => {
  showComponentModal.value = false;
});

const orderedComponents = computed(() =>
  scheme.value ? getSchemeComponentsOrdered(scheme.value.id) : []
);

const activeComponents = computed(() =>
  orderedComponents.value.filter((c) => c.state === 'active')
);

const targetScoreMax = computed(() =>
  scheme.value ? getSchemeFrameworkScoreMax(scheme.value.performance_framework_id) : 100
);

const stats = computed(() =>
  scheme.value
    ? getSchemeWeightStats(scheme.value.id)
    : { totalComponents: 0, topLevelTotal: 0, blockCount: 0 }
);

const componentsMetricValue = computed(() =>
  stats.value.blockCount > 0
    ? `${stats.value.totalComponents} (${stats.value.blockCount} block)`
    : String(stats.value.totalComponents)
);

const topWeightAlert = computed<{ title: string; description: string } | null>(() => {
  if (orderedComponents.value.length === 0) return null;
  if (Math.abs(stats.value.topLevelTotal - targetScoreMax.value) >= 0.01) {
    return {
      title: `Top-Level Weights Must Sum to ${targetScoreMax.value.toFixed(2)}%`,
      description: `Active top-level components currently sum to ${stats.value.topLevelTotal.toFixed(2)}%. Adjust top-level weights to equal ${targetScoreMax.value.toFixed(2)}%.`
    };
  }
  return null;
});

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Evaluation Schemes', to: '/pms/evaluation-schemes' },
  { label: scheme.value ? scheme.value.name : 'Evaluation Scheme' }
]);

// ─── Dossier Print / Download / CSV Export & Top-Right 3-Dot Menu ────────────
function buildSchemeExportSpec(): DossierExportSpec | null {
  const target = scheme.value;
  if (!target) return null;
  return {
    title: target.name,
    code: target.code,
    subtitle: 'Pins each objective to one weighted evaluator component so no measure is scored twice.',
    statusLabel: `${getShareStatusLabel(target.status_lookup_value_id)} · ${
      target.state === 'active' ? 'Active' : 'Inactive'
    }`,
    metadata: [
      { label: 'Code', value: target.code },
      {
        label: 'Framework',
        value: getSchemeFrameworkDisplay(target.performance_framework_id)
      },
      {
        label: 'Subject',
        value: getEvaluationSubjectLabel(target.subject_lookup_value_id)
      },
      {
        label: 'Period',
        value: getSchemePeriodDisplay(
          target.evaluation_period_type_lookup_value_id,
          target.performance_framework_id
        )
      },
      {
        label: 'Rating Level Set',
        value: getSchemeRatingLevelSetDisplay(
          target.rating_level_set_id,
          target.performance_framework_id
        )
      },
      { label: 'Scope', value: getSchemeScopeLabel(target.entity_id) },
      { label: 'Default Scheme', value: target.is_default ? 'Yes' : 'No' },
      {
        label: 'Requires Signature',
        value: target.requires_subject_signature ? 'Yes' : 'No'
      },
      {
        label: 'Top-Level Sum',
        value: `${stats.value.topLevelTotal.toFixed(2)} / ${targetScoreMax.value.toFixed(2)}%`
      }
    ],
    tableTitle: 'Components',
    columns: [
      'Component',
      'Criteria Set',
      'Weight (%)',
      'Effective Share',
      'Anonymous',
      'Rater Policy',
      'State'
    ],
    rows: orderedComponents.value.map((comp) => {
      const isBlock = hasChildHierarchyRows(comp.id, activeComponents.value);
      const raterPolicy = `${
        comp.min_evaluators ? `Min ${comp.min_evaluators} · ` : ''
      }${getMissingRuleLabel(comp.missing_rule_lookup_value_id)}`;
      return [
        comp.parent_id !== null
          ? `  ↳ ${formatComponentDisplayLabel(comp)}`
          : formatComponentDisplayLabel(comp),
        comp.evaluation_criteria_set_id
          ? getCriteriaSetCodeById(comp.evaluation_criteria_set_id)
          : '—',
        `${comp.weight_percent.toFixed(2)}%`,
        isBlock
          ? `${comp.weight_percent.toFixed(2)}% block`
          : `${computeSavedComponentEffectiveShare(comp, activeComponents.value).toFixed(2)}%`,
        comp.is_anonymous ? 'Yes' : 'No',
        raterPolicy,
        comp.state === 'active' ? 'Active' : 'Inactive'
      ];
    })
  };
}

function handleDownloadDossier() {
  const spec = buildSchemeExportSpec();
  if (!spec) return;
  const filename = triggerDossierDownload(spec);
  toast.success(`Downloaded ${filename}.`);
}

function handlePrintDossier() {
  const spec = buildSchemeExportSpec();
  if (!spec) return;
  triggerDossierPrint(spec);
}

function handleExportCsv() {
  const spec = buildSchemeExportSpec();
  if (!spec) return;
  const filename = triggerDossierCsvExport(spec);
  toast.success(`Exported ${filename}.`);
}

async function handleToggleSchemeState() {
  const target = scheme.value;
  if (!target || isLocked.value) return;
  const ok =
    target.state === 'active'
      ? await confirmDeactivate({
          entityType: 'Evaluation Scheme',
          entityName: `${target.name} (${target.code})`
        })
      : await confirmActivate({
          entityType: 'Evaluation Scheme',
          entityName: `${target.name} (${target.code})`
        });
  if (!ok) return;
  target.state = target.state === 'active' ? 'inactive' : 'active';
  recordPmsActivityChange({
    entityKind: 'evaluation_scheme',
    recordId: target.id,
    category: 'status',
    action: `changed state to ${target.state === 'active' ? 'Active' : 'Inactive'}`
  });
  toast.info(
    `"${target.name}" marked ${target.state === 'active' ? 'Active' : 'Inactive'}.`
  );
}

async function handleDeleteScheme() {
  const target = scheme.value;
  if (!target) return;
  if (isLocked.value) {
    toast.error('Locked by owning framework version.');
    return;
  }
  const schemeRefs = getEvaluationSchemeReferenceSummary(target.id);
  if (schemeRefs) {
    toast.error(`Cannot delete "${target.name}". ${schemeRefs}`);
    return;
  }
  const ok = await confirmDelete({
    entityType: 'Evaluation Scheme',
    entityName: `${target.name} (${target.code})`
  });
  if (!ok) return;
  evaluationSchemesStore.value = evaluationSchemesStore.value.filter(
    (s) => s.id !== target.id
  );
  evaluationSchemeComponentsStore.value = evaluationSchemeComponentsStore.value.filter(
    (c) => c.evaluation_scheme_id !== target.id
  );
  removePmsRecordActivityLogs('evaluation_scheme', [target.id]);
  toast.success(`Deleted "${target.name}".`);
  router.push('/pms/evaluation-schemes');
}

const topMoreMenuItems = computed<DropdownMenuItem[]>(() => {
  const target = scheme.value;
  if (!target) return [];
  return [
    {
      key: 'edit',
      label: 'Edit',
      icon: Edit2,
      disabled: isLocked.value,
      onClick: () => router.push(`/pms/evaluation-schemes/${target.id}/edit`)
    },
    {
      key: 'download',
      label: 'Download',
      icon: Download,
      onClick: handleDownloadDossier
    },
    {
      key: 'print',
      label: 'Print',
      icon: Printer,
      onClick: handlePrintDossier
    },
    {
      key: 'export',
      label: 'Export',
      icon: FileDown,
      onClick: handleExportCsv
    },
    { key: 'div-lifecycle', divider: true },
    {
      key: 'toggle-state',
      label: target.state === 'active' ? 'Deactivate' : 'Activate',
      icon: Power,
      disabled: isLocked.value,
      onClick: handleToggleSchemeState
    },
    {
      key: 'delete',
      label: 'Delete',
      icon: Trash2,
      destructive: true,
      // Always clickable: on a locked or referenced record the handler says why it cannot be deleted.
      onClick: handleDeleteScheme
    }
  ];
});

// ─── Inline Edit / Add Block Child Component Modal & Row 3-Dot Actions ───────
const showComponentModal = ref(false);
const editingComponentId = ref<number | null>(null);
const componentForm = reactive({
  parent_id: '',
  component_type_lookup_value_id: '' as EvaluationComponentType | '',
  evaluator_source_lookup_value_id: '' as EvaluatorSource | '',
  evaluation_criteria_set_id: '',
  weight_percent: '' as string | number,
  min_evaluators: '' as string | number,
  is_anonymous: false,
  missing_rule_lookup_value_id: 'block' as ComponentMissingRule
});
const componentErrors = reactive<Record<string, string>>({});

function clearComponentError(key: string) {
  if (componentErrors[key]) delete componentErrors[key];
}

const editingComponentIsGroupingBlock = computed(() => {
  if (editingComponentId.value === null) return false;
  return hasChildHierarchyRows(editingComponentId.value, activeComponents.value);
});

const modalParentBlockOptions = computed(() =>
  orderedComponents.value
    .filter(
      (c) =>
        c.parent_id === null &&
        c.state === 'active' &&
        c.id !== editingComponentId.value
    )
    .map((c) => ({
      value: String(c.id),
      label: `${formatComponentDisplayLabel(c)} (${c.weight_percent.toFixed(2)}%)`
    }))
);

/** The block the component in the modal sits in; its sub-rows share its type and criteria set. */
const modalParentBlock = computed(() =>
  editingComponentIsGroupingBlock.value || !componentForm.parent_id
    ? null
    : orderedComponents.value.find((c) => String(c.id) === componentForm.parent_id) ?? null
);
const modalInheritsSet = computed(() => modalParentBlock.value?.evaluation_criteria_set_id != null);

function applyParentBlockRules() {
  const block = modalParentBlock.value;
  if (!block) return;
  componentForm.component_type_lookup_value_id = block.component_type_lookup_value_id;
  if (block.evaluation_criteria_set_id !== null) {
    componentForm.evaluation_criteria_set_id = String(block.evaluation_criteria_set_id);
  }
}

const modalRequiresCriteriaSet = computed(() =>
  componentTypeRequiresCriteriaSet(componentForm.component_type_lookup_value_id)
);

const modalCompatibleCriteriaSetOptions = computed(() => {
  if (!scheme.value || !modalRequiresCriteriaSet.value) return [];
  return getCompatibleCriteriaSetOptions(
    scheme.value.performance_framework_id,
    componentForm.component_type_lookup_value_id,
    scheme.value.entity_id,
    componentForm.evaluation_criteria_set_id ? [componentForm.evaluation_criteria_set_id] : []
  ).map((o) => ({ value: o.value, label: o.label }));
});

const modalUsesHumanRaters = computed(
  () =>
    !editingComponentIsGroupingBlock.value &&
    evaluatorSourceUsesHumanRaters(componentForm.evaluator_source_lookup_value_id)
);

const modalAllowsAnonymity = computed(
  () =>
    !editingComponentIsGroupingBlock.value &&
    evaluatorSourceAllowsAnonymity(componentForm.evaluator_source_lookup_value_id)
);

watch(
  () => componentForm.component_type_lookup_value_id,
  (nextType) => {
    clearComponentError('component_type_lookup_value_id');
    if (!componentTypeRequiresCriteriaSet(nextType)) {
      componentForm.evaluation_criteria_set_id = '';
      clearComponentError('evaluation_criteria_set_id');
      return;
    }
    const allowed = new Set(
      modalCompatibleCriteriaSetOptions.value.map((o) => o.value)
    );
    if (
      componentForm.evaluation_criteria_set_id &&
      !allowed.has(componentForm.evaluation_criteria_set_id)
    ) {
      componentForm.evaluation_criteria_set_id = '';
    }
    applyParentBlockRules();
  }
);

watch(() => componentForm.parent_id, applyParentBlockRules);

watch(
  () => componentForm.evaluator_source_lookup_value_id,
  (nextSrc) => {
    clearComponentError('evaluator_source_lookup_value_id');
    if (!evaluatorSourceUsesHumanRaters(nextSrc)) {
      componentForm.min_evaluators = '';
      componentForm.is_anonymous = false;
      componentForm.missing_rule_lookup_value_id = 'block';
    } else if (!evaluatorSourceAllowsAnonymity(nextSrc)) {
      componentForm.is_anonymous = false;
    }
  }
);

function openAddBlockChildModal(parentCompId: number) {
  if (!scheme.value || isLocked.value) return;
  editingComponentId.value = null;
  const block = orderedComponents.value.find((c) => c.id === parentCompId);
  componentForm.parent_id = String(parentCompId);
  componentForm.component_type_lookup_value_id = block?.component_type_lookup_value_id ?? 'criteria_rating';
  componentForm.evaluator_source_lookup_value_id = 'supervisor';
  componentForm.evaluation_criteria_set_id =
    block && block.evaluation_criteria_set_id !== null ? String(block.evaluation_criteria_set_id) : '';
  componentForm.weight_percent = '';
  componentForm.min_evaluators = '';
  componentForm.is_anonymous = false;
  componentForm.missing_rule_lookup_value_id = 'block';
  Object.keys(componentErrors).forEach((k) => delete componentErrors[k]);
  showComponentModal.value = true;
}

function openEditComponentModal(comp: EvaluationSchemeComponentRecord) {
  if (!scheme.value || isLocked.value) return;
  editingComponentId.value = comp.id;
  componentForm.parent_id = comp.parent_id !== null ? String(comp.parent_id) : '';
  componentForm.component_type_lookup_value_id = comp.component_type_lookup_value_id;
  componentForm.evaluator_source_lookup_value_id = comp.evaluator_source_lookup_value_id;
  componentForm.evaluation_criteria_set_id =
    comp.evaluation_criteria_set_id !== null ? String(comp.evaluation_criteria_set_id) : '';
  componentForm.weight_percent = comp.weight_percent;
  componentForm.min_evaluators = comp.min_evaluators ?? '';
  componentForm.is_anonymous = comp.is_anonymous;
  componentForm.missing_rule_lookup_value_id = comp.missing_rule_lookup_value_id;
  Object.keys(componentErrors).forEach((k) => delete componentErrors[k]);
  showComponentModal.value = true;
}

function handleSaveComponentModal() {
  const target = scheme.value;
  if (!target || isLocked.value) return;

  Object.keys(componentErrors).forEach((k) => delete componentErrors[k]);

  if (!componentForm.component_type_lookup_value_id) {
    componentErrors.component_type_lookup_value_id = 'Component type is required.';
  }
  if (!componentForm.evaluator_source_lookup_value_id) {
    componentErrors.evaluator_source_lookup_value_id = 'Evaluator source is required.';
  }
  if (modalRequiresCriteriaSet.value && !componentForm.evaluation_criteria_set_id) {
    componentErrors.evaluation_criteria_set_id =
      'Criteria set is required for this component type.';
  }

  const rawWeight = String(componentForm.weight_percent ?? '').trim();
  const numWeight = Number(rawWeight);
  if (
    rawWeight === '' ||
    !Number.isFinite(numWeight) ||
    numWeight <= 0 ||
    numWeight > targetScoreMax.value
  ) {
    componentErrors.weight_percent = `Enter weight between 0.01 and ${targetScoreMax.value.toFixed(2)}.`;
  }

  const rawMinEval = String(componentForm.min_evaluators ?? '').trim();
  const numMinEval = rawMinEval === '' ? null : Number(rawMinEval);
  if (
    modalUsesHumanRaters.value &&
    numMinEval !== null &&
    (!Number.isInteger(numMinEval) || numMinEval < 1 || numMinEval > 100)
  ) {
    componentErrors.min_evaluators = 'Enter whole number between 1 and 100.';
  }

  if (Object.keys(componentErrors).length > 0) return;

  const parentId = editingComponentIsGroupingBlock.value
    ? null
    : componentForm.parent_id
      ? Number(componentForm.parent_id)
      : null;
  const roundedWeight = Math.round(numWeight * 100) / 100;
  const criteriaSetId = modalRequiresCriteriaSet.value
    ? Number(componentForm.evaluation_criteria_set_id)
    : null;
  const minEvaluators = modalUsesHumanRaters.value ? numMinEval : null;
  const isAnon = modalAllowsAnonymity.value ? componentForm.is_anonymous : false;
  const missingRule = modalUsesHumanRaters.value
    ? componentForm.missing_rule_lookup_value_id
    : 'block';

  if (editingComponentId.value !== null) {
    const existing = evaluationSchemeComponentsStore.value.find(
      (c) => c.id === editingComponentId.value
    );
    if (!existing) return;
    existing.parent_id = parentId;
    existing.component_type_lookup_value_id =
      componentForm.component_type_lookup_value_id as EvaluationComponentType;
    existing.evaluator_source_lookup_value_id =
      componentForm.evaluator_source_lookup_value_id as EvaluatorSource;
    existing.evaluation_criteria_set_id = criteriaSetId;
    if (editingComponentIsGroupingBlock.value) {
      // Sub-rows always share their block's type and criteria set.
      for (const child of evaluationSchemeComponentsStore.value) {
        if (child.evaluation_scheme_id === target.id && child.parent_id === existing.id) {
          child.component_type_lookup_value_id = existing.component_type_lookup_value_id;
          child.evaluation_criteria_set_id = criteriaSetId;
        }
      }
    }
    existing.weight_percent = roundedWeight;
    existing.min_evaluators = minEvaluators;
    existing.is_anonymous = isAnon;
    existing.missing_rule_lookup_value_id = missingRule;

    showComponentModal.value = false;
    const label = formatComponentDisplayLabel(existing);
    recordPmsActivityChange({
      entityKind: 'evaluation_scheme',
      recordId: target.id,
      category: 'line',
      action: `updated component "${label} (${roundedWeight.toFixed(2)}%)"`
    });
    toast.success(`Updated component "${label}".`);
    return;
  }

  const newId = nextEvaluationSchemeComponentId();
  const created: EvaluationSchemeComponentRecord = {
    id: newId,
    uuid: `esc-${target.id}-${newId}`,
    evaluation_scheme_id: target.id,
    parent_id: parentId,
    component_type_lookup_value_id:
      componentForm.component_type_lookup_value_id as EvaluationComponentType,
    evaluator_source_lookup_value_id:
      componentForm.evaluator_source_lookup_value_id as EvaluatorSource,
    evaluation_criteria_set_id: criteriaSetId,
    weight_percent: roundedWeight,
    min_evaluators: minEvaluators,
    is_anonymous: isAnon,
    missing_rule_lookup_value_id: missingRule,
    order: orderedComponents.value.length + 1,
    state: 'active'
  };
  evaluationSchemeComponentsStore.value.push(created);

  showComponentModal.value = false;
  const label = formatComponentDisplayLabel(created);
  recordPmsActivityChange({
    entityKind: 'evaluation_scheme',
    recordId: target.id,
    category: 'line',
    action: `added component "${label} (${roundedWeight.toFixed(2)}%)"`
  });
  toast.success(`Component added to "${target.name}".`);
}

async function handleToggleComponentState(comp: EvaluationSchemeComponentRecord) {
  const target = scheme.value;
  if (!target || isLocked.value) return;
  const label = formatComponentDisplayLabel(comp);
  const ok =
    comp.state === 'active'
      ? await confirmDeactivate({
          entityType: 'Scheme Component',
          entityName: label
        })
      : await confirmActivate({
          entityType: 'Scheme Component',
          entityName: label
        });
  if (!ok) return;
  comp.state = comp.state === 'active' ? 'inactive' : 'active';
  recordPmsActivityChange({
    entityKind: 'evaluation_scheme',
    recordId: target.id,
    category: 'line',
    action: `${comp.state === 'active' ? 'activated' : 'deactivated'} component "${label}"`
  });
  toast.info(
    `Component "${label}" marked ${comp.state === 'active' ? 'Active' : 'Inactive'}.`
  );
}

async function handleDeleteComponent(comp: EvaluationSchemeComponentRecord) {
  const target = scheme.value;
  if (!target || isLocked.value) return;
  const label = formatComponentDisplayLabel(comp);
  const childIds = evaluationSchemeComponentsStore.value
    .filter((c) => c.evaluation_scheme_id === target.id && c.parent_id === comp.id)
    .map((c) => c.id);
  for (const id of [comp.id, ...childIds]) {
    const compRefs = getSchemeComponentReferenceSummary(id);
    if (compRefs) {
      toast.error(`Cannot delete component "${label}". ${compRefs}`);
      return;
    }
  }
  const ok = await confirmDelete({
    entityType: 'Scheme Component',
    entityName:
      childIds.length > 0 ? `${label} (+${childIds.length} block children)` : label
  });
  if (!ok) return;
  const removeSet = new Set<number>([comp.id, ...childIds]);
  evaluationSchemeComponentsStore.value = evaluationSchemeComponentsStore.value.filter(
    (c) => !removeSet.has(c.id)
  );
  recordPmsActivityChange({
    entityKind: 'evaluation_scheme',
    recordId: target.id,
    category: 'line',
    action: `deleted component "${label}"`
  });
  toast.success(`Deleted component "${label}".`);
}

function getComponentRowActionItems(
  comp: EvaluationSchemeComponentRecord
): DropdownMenuItem[] {
  const items: DropdownMenuItem[] = [
    {
      key: 'edit',
      label: 'Edit',
      icon: Edit2,
      disabled: isLocked.value,
      onClick: () => openEditComponentModal(comp)
    }
  ];
  if (comp.parent_id === null) {
    items.push({
      key: 'add-block-child',
      label: 'Add Block Child',
      icon: Plus,
      disabled: isLocked.value,
      onClick: () => openAddBlockChildModal(comp.id)
    });
  }
  items.push(
    { key: 'div-row-state', divider: true },
    {
      key: 'toggle-state',
      label: comp.state === 'active' ? 'Deactivate' : 'Activate',
      icon: Power,
      disabled: isLocked.value,
      onClick: () => handleToggleComponentState(comp)
    },
    {
      key: 'delete',
      label: 'Delete',
      icon: Trash2,
      destructive: true,
      disabled: isLocked.value,
      onClick: () => handleDeleteComponent(comp)
    }
  );
  return items;
}
</script>

<template>
  <div class="detail-page">
    <!-- Transparent Top Breadcrumb Bar with Far-Right 3-Dot Operational Menu -->
    <div class="detail-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template v-if="scheme" #badge>
          <BaseBadge
            :color="getShareStatusBadgeColor(scheme.status_lookup_value_id)"
            size="sm"
            rounded="pill"
          >
            {{ getShareStatusLabel(scheme.status_lookup_value_id) }}
          </BaseBadge>
        </template>
      </AppBreadcrumb>

      <div v-if="scheme" class="top-actions">
        <BaseDropdownMenu :items="topMoreMenuItems" align="right" minWidth="196px">
          <template #trigger="{ toggle }">
            <AppButton
              variant="secondary-gray"
              size="sm"
              :iconOnly="true"
              aria-label="More actions"
              @click="toggle"
            >
              <MoreVertical :size="16" />
            </AppButton>
          </template>
        </BaseDropdownMenu>
      </div>
    </div>

    <section v-if="!scheme" class="detail-card">
      <BaseAlert
        type="subtle"
        status="warning"
        title="Evaluation Scheme Not Found"
        description="The requested evaluation scheme could not be found."
      />
    </section>

    <template v-else>
      <!-- Overview -->
      <section class="detail-card">
        <div class="section-header-row">
          <h2 class="section-title">Overview</h2>
          <BaseTooltip
            v-if="isLocked"
            text="Locked by Owning Framework Version"
            supporting-text="Period scorecards already exist on the owning framework version. Issue a new framework version to modify scheme rules or component shares."
            placement="bottom"
            arrow-align="end"
            :click-to-open="true"
          >
            <BaseBadge color="blue" size="sm" clickable>
              <template #icon-left><Lock :size="12" /></template>
              Locked Scheme
            </BaseBadge>
          </BaseTooltip>
        </div>

        <div class="kv-grid-3">
          <div class="kv-item">
            <span class="kv-label">Code</span>
            <span class="kv-value kv-strong tabular-nums">{{ scheme.code }}</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Framework</span>
            <span class="kv-value">
              {{ getSchemeFrameworkDisplay(scheme.performance_framework_id) }}
            </span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Subject</span>
            <BaseBadge
              :color="getEvaluationSubjectBadgeColor(scheme.subject_lookup_value_id)"
              size="sm"
              rounded="pill"
            >
              {{ getEvaluationSubjectLabel(scheme.subject_lookup_value_id) }}
            </BaseBadge>
          </div>
          <div class="kv-item">
            <span class="kv-label">Period</span>
            <span class="kv-value">
              {{ getSchemePeriodDisplay(scheme.evaluation_period_type_lookup_value_id, scheme.performance_framework_id) }}
            </span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Rating Level Set</span>
            <span class="kv-value">
              {{ getSchemeRatingLevelSetDisplay(scheme.rating_level_set_id, scheme.performance_framework_id) }}
            </span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Scope</span>
            <span class="kv-value">{{ getSchemeScopeLabel(scheme.entity_id) }}</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Default Scheme</span>
            <span class="kv-value">
              {{ scheme.is_default ? 'Yes (used when no scheme scope rule matches)' : 'No (routed by scheme scope rules)' }}
            </span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Requires Signature</span>
            <span class="kv-value"><FormToggle :model-value="Boolean(scheme.requires_subject_signature)" size="sm" disabled :label="scheme.requires_subject_signature ? 'Yes' : 'No'" /></span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Components</span>
            <span class="kv-value tabular-nums">{{ componentsMetricValue }}</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Top-Level Sum</span>
            <span class="kv-value kv-strong tabular-nums">
              {{ stats.topLevelTotal.toFixed(2) }} / {{ targetScoreMax.toFixed(2) }}%
            </span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Status</span>
            <BaseBadge
              :color="getShareStatusBadgeColor(scheme.status_lookup_value_id)"
              size="sm"
              rounded="pill"
            >
              {{ getShareStatusLabel(scheme.status_lookup_value_id) }}
            </BaseBadge>
          </div>
          <div class="kv-item">
            <span class="kv-label">State</span>
            <BaseBadge
              :color="scheme.state === 'active' ? 'success' : 'gray'"
              size="sm"
              rounded="pill"
            >
              {{ scheme.state === 'active' ? 'Active' : 'Inactive' }}
            </BaseBadge>
          </div>
        </div>
      </section>

      <!-- 2-Level Block & Component Breakdown -->
      <section class="detail-card">
        <div class="section-header-row">
          <div class="section-heading-group">
            <h2 class="section-title">Components</h2>
            <p class="section-subtitle">
              Top-level weights total the framework maximum; sub-rows share their block's weight.
            </p>
          </div>
        </div>

        <BaseAlert
          v-if="topWeightAlert"
          type="subtle"
          status="warning"
          :title="topWeightAlert.title"
          :description="topWeightAlert.description"
        />

        <div class="table-wrap">
          <table class="erp-table detail-table">
            <thead>
              <tr>
                <th class="th-lead">Component</th>
                <th>Criteria Set</th>
                <th>Weight (%)</th>
                <th>Effective Share</th>
                <th>Anonymous</th>
                <th>Rater Policy</th>
                <th>State</th>
                <th class="th-actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="orderedComponents.length === 0">
                <td colspan="8" class="empty-cell">No components configured yet.</td>
              </tr>
              <tr v-for="comp in orderedComponents" :key="comp.id">
                <td class="td-lead">
                  <HierarchyLeadCell
                    :display-text="formatComponentDisplayLabel(comp)"
                    :editable="false"
                    :is-child="comp.parent_id !== null"
                    :is-group-header="hasChildHierarchyRows(comp.id, activeComponents)"
                    group-hint="Grouping block — children share block weight proportionally"
                  />
                </td>
                <td class="tabular-nums">
                  <router-link
                    v-if="comp.evaluation_criteria_set_id"
                    :to="`/pms/criteria-sets/${comp.evaluation_criteria_set_id}`"
                    class="inline-entity-link tabular-nums"
                  >
                    {{ getCriteriaSetCodeById(comp.evaluation_criteria_set_id) }}
                  </router-link>
                  <span v-else>—</span>
                </td>
                <td class="tabular-nums">{{ comp.weight_percent.toFixed(2) }}%</td>
                <td class="tabular-nums">
                  <BaseBadge
                    v-if="hasChildHierarchyRows(comp.id, activeComponents)"
                    color="indigo"
                    size="sm"
                    rounded="pill"
                  >
                    {{ comp.weight_percent.toFixed(2) }}% block
                  </BaseBadge>
                  <span v-else class="kv-strong">
                    {{ computeSavedComponentEffectiveShare(comp, activeComponents).toFixed(2) }}%
                  </span>
                </td>
                <td>
                  <FormToggle :modelValue="comp.is_anonymous" size="sm" disabled :label="comp.is_anonymous ? 'Yes' : 'No'" />
                </td>
                <td>
                  <template v-if="comp.min_evaluators">
                    Min {{ comp.min_evaluators }} ·
                  </template>
                  {{ getMissingRuleLabel(comp.missing_rule_lookup_value_id) }}
                </td>
                <td>
                  <BaseBadge
                    :color="comp.state === 'active' ? 'success' : 'gray'"
                    size="sm"
                    rounded="pill"
                  >
                    {{ comp.state === 'active' ? 'Active' : 'Inactive' }}
                  </BaseBadge>
                </td>
                <td class="td-actions" @click.stop>
                  <BaseDropdownMenu
                    :items="getComponentRowActionItems(comp)"
                    align="right"
                    minWidth="188px"
                  >
                    <template #trigger="{ toggle }">
                      <button
                        type="button"
                        class="btn-action-dots"
                        :aria-label="`Actions for ${formatComponentDisplayLabel(comp)}`"
                        @click.stop="toggle"
                      >
                        <MoreVertical :size="18" />
                      </button>
                    </template>
                  </BaseDropdownMenu>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <ActivityLogSection :entries="activityLogs" />

      <!-- Compact Modal: `Edit Component` / `Add Block Child` -->
      <QuickCreateModal
        v-model:show="showComponentModal"
        :title="
          editingComponentId !== null
            ? `Edit Component — ${scheme.name}`
            : `Add Block Child — ${scheme.name}`
        "
        save-label="Save"
        :show-expand-button="false"
        width="md"
        @save="handleSaveComponentModal"
      >
        <div class="modal-form-stack">
          <div class="modal-grid-2">
            <FormSelect
              v-model="componentForm.parent_id"
              label="Parent Block"
              placeholder="Select Block"
              :options="modalParentBlockOptions"
              :clearable="true"
              :disabled="editingComponentIsGroupingBlock"
              :hint="
                editingComponentIsGroupingBlock
                  ? 'Grouping blocks with child rows stay top-level'
                  : 'Leave blank for a top-level component'
              "
              :teleport="true"
            />
            <FormSelect
              v-model="componentForm.component_type_lookup_value_id"
              label="Component Type"
              placeholder="Select Type"
              :options="evaluationComponentTypeOptions"
              required
              :disabled="modalParentBlock !== null"
              :hint="modalParentBlock ? 'Set on the block' : ''"
              :error="componentErrors.component_type_lookup_value_id"
              :teleport="true"
            />
            <FormSelect
              v-model="componentForm.evaluator_source_lookup_value_id"
              label="Evaluator Source"
              placeholder="Select Evaluator"
              :options="evaluatorSourceOptions"
              required
              :error="componentErrors.evaluator_source_lookup_value_id"
              :teleport="true"
            />
            <FormInput
              v-model="componentForm.weight_percent"
              type="number"
              :min="0.01"
              :max="targetScoreMax"
              :step="1"
              label="Weight (%)"
              placeholder=""
              required
              :error="componentErrors.weight_percent"
              @update:model-value="clearComponentError('weight_percent')"
            />
            <FormSelect
              v-if="modalRequiresCriteriaSet"
              v-model="componentForm.evaluation_criteria_set_id"
              label="Criteria Set"
              placeholder="Select Criteria Set"
              :options="modalCompatibleCriteriaSetOptions"
              required
              :disabled="modalInheritsSet"
              :hint="modalInheritsSet ? 'Set on the block' : ''"
              :error="componentErrors.evaluation_criteria_set_id"
              :teleport="true"
              @update:model-value="clearComponentError('evaluation_criteria_set_id')"
            />
            <FormInput
              v-if="modalUsesHumanRaters"
              v-model="componentForm.min_evaluators"
              type="number"
              :min="1"
              :max="100"
              :step="1"
              label="Min Evaluators"
              placeholder=""
              :error="componentErrors.min_evaluators"
              @update:model-value="clearComponentError('min_evaluators')"
            />
            <FormSelect
              v-if="modalUsesHumanRaters"
              v-model="componentForm.missing_rule_lookup_value_id"
              label="Missing Rule"
              placeholder="Select Rule"
              :options="componentMissingRuleOptions"
              :teleport="true"
            />
          </div>
          <FormCheckbox
            v-if="modalAllowsAnonymity"
            v-model="componentForm.is_anonymous"
            size="sm"
            label="Anonymous Raters"
            description="Conceals individual rater identities from the evaluated subject."
          />
        </div>
      </QuickCreateModal>
    </template>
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
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.detail-card {
  display: flex;
  flex-direction: column;
  gap: 20px;
  background-color: var(--alias-color-background-surface-elevated);
  border: 1px solid var(--alias-color-border-subtle);
  border-radius: var(--alias-radius-2xl);
  padding: 24px;
}

.section-header-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.section-heading-group {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.section-title {
  margin: 0;
  font-size: var(--qmt-font-size-md);
  font-weight: 600;
  line-height: 20px;
  color: var(--alias-color-text-secondary);
}

.section-subtitle {
  margin: 0;
  font-size: var(--qmt-font-size-sm);
  font-weight: 400;
  line-height: 18px;
  color: var(--alias-color-text-tertiary);
}

.table-wrap {
  width: 100%;
  overflow-x: auto;
  border: 1px solid var(--alias-color-border-subtle);
  border-radius: var(--alias-radius-xl);
}

.detail-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  font-family: var(--qmt-font-family-sans);
}

.detail-table th {
  height: 34px;
  padding: 7px 14px;
  font-size: var(--qmt-font-size-xs);
  font-weight: 600;
  line-height: 16px;
  color: var(--alias-color-text-secondary);
  background-color: var(--alias-color-background-primary);
  border-bottom: 1px solid var(--alias-color-border-subtle);
  white-space: nowrap;
}

.detail-table td {
  height: 38px;
  padding: 9px 14px;
  font-size: var(--qmt-font-size-sm);
  font-weight: 400;
  line-height: 18px;
  color: var(--alias-color-text-secondary);
  border-bottom: 1px solid var(--alias-color-border-subtle);
  vertical-align: middle;
}

.detail-table tbody tr:last-child td {
  border-bottom: none;
}

.th-lead,
.td-lead {
  padding-left: 18px !important;
  min-width: 220px;
  max-width: 320px;
}

.th-actions {
  width: 80px;
  text-align: center !important;
  padding-right: 18px !important;
}

.td-actions {
  width: 80px;
  text-align: center;
  padding-right: 18px !important;
}

.btn-action-dots {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  padding: 0;
  border: none;
  border-radius: var(--alias-radius-md);
  background: transparent;
  color: var(--alias-color-icon-secondary);
  cursor: pointer;
  transition: background-color 0.14s ease, color 0.14s ease;
}

.btn-action-dots:hover {
  background-color: var(--alias-color-background-surface-subtle);
}

.empty-cell {
  text-align: left;
  padding: 28px 18px !important;
  color: var(--alias-color-text-tertiary) !important;
  font-size: var(--qmt-font-size-sm);
}

.kv-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px;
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

.modal-form-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.modal-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

@media (max-width: 860px) {
  .kv-grid-3 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 560px) {
  .kv-grid-3,
  .modal-grid-2 {
    grid-template-columns: 1fr;
  }
}
</style>
