<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  Download,
  Edit2,
  FileDown,
  Lock,
  MoreVertical,
  Plus,
  Power,
  Printer,
  Trash2
} from 'lucide-vue-next';
import AppBreadcrumb, {
  type BreadcrumbItem
} from '../../components/common/navigation/AppBreadcrumb.vue';
import AppDataTable from '../../components/common/tables/AppDataTable.vue';
import ActivityLogSection from '../../components/common/ui/ActivityLogSection.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseDropdownMenu, {
  type DropdownMenuItem
} from '../../components/common/overlays/BaseDropdownMenu.vue';
import BaseTooltip from '../../components/common/ui/BaseTooltip.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import HierarchyLeadCell from '../../components/common/tables/HierarchyLeadCell.vue';
import { hasChildHierarchyRows } from '../../components/common/tables/hierarchyRows';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import { useToast } from '../../composables/useToast';
import {
  evaluationCriteriaSetsStore,
  evaluationCriteriaStore,
  competencyCatalogOptions,
  getCriteriaUseLabel,
  getCriteriaUseBadgeColor,
  getCompetencyLabel,
  getCriteriaSetScaleLabel,
  getCriteriaSetScaleCode,
  getCriteriaSetFrameworkDisplay,
  getCriteriaSetScopeLabel,
  getShareStatusLabel,
  getShareStatusBadgeColor,
  getSetCriteriaOrdered,
  getSetLeafWeightStats,
  nextEvaluationCriterionId,
  type CompetencyCatalogKey,
  type EvaluationCriterionRecord
} from './evaluationCriteriaSetData';
import {
  getCriteriaSetLockInfo,
  getCriteriaSetReferenceSummary,
  getCriterionReferenceSummary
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

const setId = computed(() => Number(route.params.id));
const criteriaSet = computed(
  () => evaluationCriteriaSetsStore.value.find((s) => s.id === setId.value) ?? null
);

const lockInfo = computed(() => getCriteriaSetLockInfo(criteriaSet.value));
const isLocked = computed(() => lockInfo.value.locked);
const referenceSummary = computed(() =>
  criteriaSet.value ? getCriteriaSetReferenceSummary(criteriaSet.value.id) : null
);

const activityLogs = computed(() =>
  getPmsRecordActivityLogs('criteria_set', criteriaSet.value?.id)
);

watch(setId, () => {
  showCriterionModal.value = false;
});

const orderedCriteria = computed(() =>
  criteriaSet.value ? getSetCriteriaOrdered(criteriaSet.value.id) : []
);

const activeCriteria = computed(() =>
  orderedCriteria.value.filter((c) => c.state === 'active')
);

// Detail view: every criterion in its stored order, with no search, sort, filter or paging.
type CriterionRow = (typeof orderedCriteria.value)[number];

/** Top-level criteria, each followed by its sub-criteria. */
const visibleCriteria = computed(() => {
  const all = orderedCriteria.value;
  const ids = new Set(all.map((crit) => crit.id));
  const byOrder = (a: CriterionRow, b: CriterionRow) => a.order - b.order;
  return all
    .filter((crit) => crit.parent_id === null || !ids.has(crit.parent_id))
    .sort(byOrder)
    .flatMap((top) => {
      return [top, ...all.filter((crit) => crit.parent_id === top.id).sort(byOrder)];
    });
});

const stats = computed(() =>
  criteriaSet.value
    ? getSetLeafWeightStats(criteriaSet.value.id)
    : { totalCriteria: 0, leafCount: 0, groupCount: 0, leafWeightTotal: 0 }
);

const ratedLeavesMetricValue = computed(() =>
  stats.value.groupCount > 0
    ? `${stats.value.leafCount} (${stats.value.groupCount} group)`
    : String(stats.value.leafCount)
);

const leafWeightAlert = computed<{ title: string; description: string } | null>(() => {
  if (orderedCriteria.value.length === 0) return null;
  if (Math.abs(stats.value.leafWeightTotal - 100) >= 0.01) {
    return {
      title: 'Rated Leaf Weights Must Total 100%',
      description: `Active leaf criteria currently total ${stats.value.leafWeightTotal.toFixed(2)}%. Adjust leaf weights so rated items equal 100.00%.`
    };
  }
  return null;
});

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Criteria Sets', to: '/pms/criteria-sets' },
  { label: criteriaSet.value ? criteriaSet.value.name : 'Criteria Set' }
]);

function stripRichHtml(html: string | null | undefined): string {
  if (!html) return '';
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

// ─── Dossier Print / Download / CSV Export & Top-Right 3-Dot Menu ────────────
function buildCriteriaSetExportSpec(): DossierExportSpec | null {
  const target = criteriaSet.value;
  if (!target) return null;
  return {
    title: target.name,
    code: target.code,
    subtitle: stripRichHtml(target.description) || undefined,
    statusLabel: `${getShareStatusLabel(target.status_lookup_value_id)} · ${
      target.state === 'active' ? 'Active' : 'Inactive'
    }`,
    metadata: [
      { label: 'Code', value: target.code },
      { label: 'Purpose', value: getCriteriaUseLabel(target.use_lookup_value_id) },
      { label: 'Rating Scale', value: getCriteriaSetScaleLabel(target.rating_scale_id) },
      {
        label: 'Framework',
        value: getCriteriaSetFrameworkDisplay(target.performance_framework_id)
      },
      { label: 'Scope', value: getCriteriaSetScopeLabel(target.entity_id) },
      {
        label: 'Pass Score',
        value: target.pass_score !== null ? target.pass_score.toFixed(2) : '—'
      },
      { label: 'Rated Leaves', value: ratedLeavesMetricValue.value },
      {
        label: 'Leaf Weight Total',
        value: `${stats.value.leafWeightTotal.toFixed(2)}%`
      }
    ],
    tableTitle: 'Criteria',
    columns: [
      'Criterion',
      'Competency',
      'Rating Role',
      'Weight (%)',
      'Description',
      'State'
    ],
    rows: orderedCriteria.value.map((crit) => {
      const isGroup = hasChildHierarchyRows(crit.id, activeCriteria.value);
      return [
        crit.parent_id !== null ? `  ↳ ${crit.name}` : crit.name,
        crit.competency_lookup_value_id
          ? getCompetencyLabel(crit.competency_lookup_value_id)
          : '—',
        isGroup ? 'Group Header' : 'Rated Leaf',
        `${crit.weight_percent.toFixed(2)}%`,
        crit.description || '—',
        crit.state === 'active' ? 'Active' : 'Inactive'
      ];
    })
  };
}

function handleDownloadDossier() {
  const spec = buildCriteriaSetExportSpec();
  if (!spec) return;
  const filename = triggerDossierDownload(spec);
  toast.success(`Downloaded ${filename}.`);
}

function handlePrintDossier() {
  const spec = buildCriteriaSetExportSpec();
  if (!spec) return;
  triggerDossierPrint(spec);
}

function handleExportCsv() {
  const spec = buildCriteriaSetExportSpec();
  if (!spec) return;
  const filename = triggerDossierCsvExport(spec);
  toast.success(`Exported ${filename}.`);
}

async function handleToggleSetState() {
  const target = criteriaSet.value;
  if (!target || isLocked.value) return;
  const ok =
    target.state === 'active'
      ? await confirmDeactivate({
          entityType: 'Criteria Set',
          entityName: `${target.name} (${target.code})`
        })
      : await confirmActivate({
          entityType: 'Criteria Set',
          entityName: `${target.name} (${target.code})`
        });
  if (!ok) return;
  target.state = target.state === 'active' ? 'inactive' : 'active';
  recordPmsActivityChange({
    entityKind: 'criteria_set',
    recordId: target.id,
    category: 'status',
    action: `changed state to ${target.state === 'active' ? 'Active' : 'Inactive'}`
  });
  toast.info(
    `"${target.name}" marked ${target.state === 'active' ? 'Active' : 'Inactive'}.`
  );
}

async function handleDeleteSet() {
  const target = criteriaSet.value;
  if (!target) return;
  if (isLocked.value) {
    toast.error(lockInfo.value.reason);
    return;
  }
  if (referenceSummary.value) {
    toast.error(`Cannot delete "${target.name}" — ${referenceSummary.value}`);
    return;
  }
  const ok = await confirmDelete({
    entityType: 'Criteria Set',
    entityName: `${target.name} (${target.code})`
  });
  if (!ok) return;
  evaluationCriteriaSetsStore.value = evaluationCriteriaSetsStore.value.filter(
    (s) => s.id !== target.id
  );
  evaluationCriteriaStore.value = evaluationCriteriaStore.value.filter(
    (c) => c.evaluation_criteria_set_id !== target.id
  );
  removePmsRecordActivityLogs('criteria_set', [target.id]);
  toast.success(`Deleted "${target.name}".`);
  router.push('/pms/criteria-sets');
}

const topMoreMenuItems = computed<DropdownMenuItem[]>(() => {
  const target = criteriaSet.value;
  if (!target) return [];
  return [
    {
      key: 'edit',
      label: 'Edit',
      icon: Edit2,
      disabled: isLocked.value,
      onClick: () => router.push(`/pms/criteria-sets/${target.id}/edit`)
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
      onClick: handleToggleSetState
    },
    {
      key: 'delete',
      label: 'Delete',
      icon: Trash2,
      destructive: true,
      // Always clickable: on a locked or referenced record the handler says why it cannot be deleted.
      onClick: handleDeleteSet
    }
  ];
});

// ─── Add / Edit Criterion Modal & Child Table Row 3-Dot Actions ──────────────
const showCriterionModal = ref(false);
const editingCriterionId = ref<number | null>(null);
const criterionForm = reactive({
  parent_id: '',
  name: '',
  competency_lookup_value_id: '' as CompetencyCatalogKey | '',
  weight_percent: '' as string | number,
  description: ''
});
const criterionErrors = reactive<Record<string, string>>({});

function clearCriterionError(key: string) {
  if (criterionErrors[key]) delete criterionErrors[key];
}

const editingCriterionIsGroupHeader = computed(() => {
  if (editingCriterionId.value === null) return false;
  return hasChildHierarchyRows(editingCriterionId.value, activeCriteria.value);
});

const modalParentCriterionOptions = computed(() =>
  orderedCriteria.value
    .filter(
      (c) =>
        c.parent_id === null &&
        c.state === 'active' &&
        c.id !== editingCriterionId.value
    )
    .map((c) => ({ value: String(c.id), label: c.name }))
);

function syncParentGroupRollup(setRecordId: number, parentId: number | null) {
  if (parentId === null) return;
  const parentRec = evaluationCriteriaStore.value.find((c) => c.id === parentId);
  if (!parentRec) return;
  const activeChildren = evaluationCriteriaStore.value.filter(
    (c) =>
      c.evaluation_criteria_set_id === setRecordId &&
      c.parent_id === parentId &&
      c.state === 'active'
  );
  if (activeChildren.length > 0) {
    const childSum = activeChildren.reduce((acc, c) => acc + c.weight_percent, 0);
    parentRec.weight_percent = Math.round(childSum * 100) / 100;
  }
}

function openAddCriterionModal(presetParentId: number | null = null) {
  if (!criteriaSet.value || isLocked.value) return;
  editingCriterionId.value = null;
  criterionForm.parent_id = presetParentId !== null ? String(presetParentId) : '';
  criterionForm.name = '';
  criterionForm.competency_lookup_value_id = '';
  criterionForm.weight_percent = '';
  criterionForm.description = '';
  Object.keys(criterionErrors).forEach((k) => delete criterionErrors[k]);
  showCriterionModal.value = true;
}

function openEditCriterionModal(crit: EvaluationCriterionRecord) {
  if (!criteriaSet.value || isLocked.value) return;
  editingCriterionId.value = crit.id;
  criterionForm.parent_id = crit.parent_id !== null ? String(crit.parent_id) : '';
  criterionForm.name = crit.name;
  criterionForm.competency_lookup_value_id = crit.competency_lookup_value_id ?? '';
  criterionForm.weight_percent = crit.weight_percent;
  criterionForm.description = crit.description ?? '';
  Object.keys(criterionErrors).forEach((k) => delete criterionErrors[k]);
  showCriterionModal.value = true;
}

function handleSaveCriterion() {
  const target = criteriaSet.value;
  if (!target || isLocked.value) return;

  Object.keys(criterionErrors).forEach((k) => delete criterionErrors[k]);
  const cleanName = criterionForm.name.trim();
  const parentId = editingCriterionIsGroupHeader.value
    ? null
    : criterionForm.parent_id
      ? Number(criterionForm.parent_id)
      : null;

  if (!cleanName) {
    criterionErrors.name = 'Criterion name is required.';
  } else if (
    orderedCriteria.value.some(
      (c) =>
        c.id !== editingCriterionId.value &&
        c.parent_id === parentId &&
        c.name.trim().toLowerCase() === cleanName.toLowerCase()
    )
  ) {
    criterionErrors.name = 'A sibling criterion with this name already exists.';
  }

  const rawWeight = String(criterionForm.weight_percent ?? '').trim();
  const numWeight = Number(rawWeight);
  if (
    !editingCriterionIsGroupHeader.value &&
    (rawWeight === '' || !Number.isFinite(numWeight) || numWeight <= 0 || numWeight > 100)
  ) {
    criterionErrors.weight_percent = 'Enter weight between 0.01 and 100.';
  }

  if (Object.keys(criterionErrors).length > 0) return;

  if (editingCriterionId.value !== null) {
    const existing = evaluationCriteriaStore.value.find(
      (c) => c.id === editingCriterionId.value
    );
    if (!existing) return;
    const prevParentId = existing.parent_id;
    existing.parent_id = parentId;
    existing.name = cleanName;
    existing.description = criterionForm.description.trim() || null;
    existing.competency_lookup_value_id = criterionForm.competency_lookup_value_id
      ? (criterionForm.competency_lookup_value_id as CompetencyCatalogKey)
      : null;
    if (!editingCriterionIsGroupHeader.value) {
      existing.weight_percent = Math.round(numWeight * 100) / 100;
    }

    syncParentGroupRollup(target.id, prevParentId);
    syncParentGroupRollup(target.id, parentId);
    if (editingCriterionIsGroupHeader.value) {
      syncParentGroupRollup(target.id, existing.id);
    }

    showCriterionModal.value = false;
    recordPmsActivityChange({
      entityKind: 'criteria_set',
      recordId: target.id,
      category: 'line',
      action: `updated criterion "${cleanName} (${existing.weight_percent.toFixed(2)}%)"`
    });
    toast.success(`Updated criterion "${cleanName}".`);
    return;
  }

  const newId = nextEvaluationCriterionId();
  const roundedWeight = Math.round(numWeight * 100) / 100;
  evaluationCriteriaStore.value.push({
    id: newId,
    uuid: `ec-${target.id}-${newId}`,
    evaluation_criteria_set_id: target.id,
    parent_id: parentId,
    name: cleanName,
    description: criterionForm.description.trim() || null,
    competency_lookup_value_id: criterionForm.competency_lookup_value_id
      ? (criterionForm.competency_lookup_value_id as CompetencyCatalogKey)
      : null,
    weight_percent: roundedWeight,
    order: orderedCriteria.value.length + 1,
    state: 'active'
  });

  syncParentGroupRollup(target.id, parentId);

  showCriterionModal.value = false;
  recordPmsActivityChange({
    entityKind: 'criteria_set',
    recordId: target.id,
    category: 'line',
    action: `added criterion "${cleanName} (${roundedWeight.toFixed(2)}%)"`
  });
  toast.success(`Criterion added to "${target.name}".`);
}

async function handleToggleCriterionState(crit: EvaluationCriterionRecord) {
  const target = criteriaSet.value;
  if (!target || isLocked.value) return;
  const ok =
    crit.state === 'active'
      ? await confirmDeactivate({
          entityType: 'Criterion',
          entityName: crit.name
        })
      : await confirmActivate({
          entityType: 'Criterion',
          entityName: crit.name
        });
  if (!ok) return;
  crit.state = crit.state === 'active' ? 'inactive' : 'active';
  syncParentGroupRollup(target.id, crit.parent_id);
  recordPmsActivityChange({
    entityKind: 'criteria_set',
    recordId: target.id,
    category: 'line',
    action: `${crit.state === 'active' ? 'activated' : 'deactivated'} criterion "${crit.name}"`
  });
  toast.info(
    `Criterion "${crit.name}" marked ${crit.state === 'active' ? 'Active' : 'Inactive'}.`
  );
}

async function handleDeleteCriterion(crit: EvaluationCriterionRecord) {
  const target = criteriaSet.value;
  if (!target || isLocked.value) return;
  const childIds = evaluationCriteriaStore.value
    .filter(
      (c) => c.evaluation_criteria_set_id === target.id && c.parent_id === crit.id
    )
    .map((c) => c.id);
  for (const id of [crit.id, ...childIds]) {
    const critRefs = getCriterionReferenceSummary(id);
    if (critRefs) {
      toast.error(`Cannot delete criterion "${crit.name}". ${critRefs}`);
      return;
    }
  }
  const ok = await confirmDelete({
    entityType: 'Criterion',
    entityName:
      childIds.length > 0
        ? `${crit.name} (+${childIds.length} sub-criteria)`
        : crit.name
  });
  if (!ok) return;
  const removeSet = new Set<number>([crit.id, ...childIds]);
  const parentId = crit.parent_id;
  evaluationCriteriaStore.value = evaluationCriteriaStore.value.filter(
    (c) => !removeSet.has(c.id)
  );
  syncParentGroupRollup(target.id, parentId);
  recordPmsActivityChange({
    entityKind: 'criteria_set',
    recordId: target.id,
    category: 'line',
    action: `deleted criterion "${crit.name}"`
  });
  toast.success(`Deleted criterion "${crit.name}".`);
}

function getCriterionRowActionItems(crit: EvaluationCriterionRecord): DropdownMenuItem[] {
  const items: DropdownMenuItem[] = [
    {
      key: 'edit',
      label: 'Edit',
      icon: Edit2,
      disabled: isLocked.value,
      onClick: () => openEditCriterionModal(crit)
    }
  ];
  if (crit.parent_id === null) {
    items.push({
      key: 'add-sub',
      label: 'Add Sub-Criterion',
      icon: Plus,
      disabled: isLocked.value,
      onClick: () => openAddCriterionModal(crit.id)
    });
  }
  items.push(
    { key: 'div-row-state', divider: true },
    {
      key: 'toggle-state',
      label: crit.state === 'active' ? 'Deactivate' : 'Activate',
      icon: Power,
      disabled: isLocked.value,
      onClick: () => handleToggleCriterionState(crit)
    },
    {
      key: 'delete',
      label: 'Delete',
      icon: Trash2,
      destructive: true,
      disabled: isLocked.value,
      onClick: () => handleDeleteCriterion(crit)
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
        <template v-if="criteriaSet" #badge>
          <BaseBadge
            :color="getShareStatusBadgeColor(criteriaSet.status_lookup_value_id)"
            size="sm"
            rounded="pill"
          >
            {{ getShareStatusLabel(criteriaSet.status_lookup_value_id) }}
          </BaseBadge>
        </template>
      </AppBreadcrumb>

      <div v-if="criteriaSet" class="top-actions">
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

    <section v-if="!criteriaSet" class="detail-card">
      <BaseAlert
        type="subtle"
        status="warning"
        title="Criteria Set Not Found"
        description="The requested evaluation criteria set could not be found."
      />
    </section>

    <template v-else>
      <!-- Overview -->
      <section class="detail-card">
        <div class="section-header-row">
          <h2 class="section-title">Overview</h2>
          <BaseTooltip
            v-if="isLocked"
            text="Read-Only Criteria Set"
            :supporting-text="lockInfo.reason"
            placement="bottom"
            arrow-align="end"
            :click-to-open="true"
          >
            <BaseBadge color="blue" size="sm" clickable>
              <template #icon-left><Lock :size="12" /></template>
              Locked Set
            </BaseBadge>
          </BaseTooltip>
        </div>

        <div class="kv-grid-3">
          <div class="kv-item">
            <span class="kv-label">Code</span>
            <span class="kv-value kv-strong tabular-nums">{{ criteriaSet.code }}</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Purpose</span>
            <BaseBadge
              :color="getCriteriaUseBadgeColor(criteriaSet.use_lookup_value_id)"
              size="sm"
              rounded="pill"
            >
              {{ getCriteriaUseLabel(criteriaSet.use_lookup_value_id) }}
            </BaseBadge>
          </div>
          <div class="kv-item">
            <span class="kv-label">Rating Scale</span>
            <span class="kv-value">{{ getCriteriaSetScaleLabel(criteriaSet.rating_scale_id) }}</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Framework</span>
            <span class="kv-value">
              {{ getCriteriaSetFrameworkDisplay(criteriaSet.performance_framework_id) }}
            </span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Scope</span>
            <span class="kv-value">{{ getCriteriaSetScopeLabel(criteriaSet.entity_id) }}</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Pass Score</span>
            <span class="kv-value tabular-nums">
              {{ criteriaSet.pass_score !== null ? criteriaSet.pass_score.toFixed(2) : '—' }}
            </span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Status</span>
            <BaseBadge
              :color="getShareStatusBadgeColor(criteriaSet.status_lookup_value_id)"
              size="sm"
              rounded="pill"
            >
              {{ getShareStatusLabel(criteriaSet.status_lookup_value_id) }}
            </BaseBadge>
          </div>
          <div class="kv-item">
            <span class="kv-label">State</span>
            <BaseBadge
              :color="criteriaSet.state === 'active' ? 'success' : 'gray'"
              size="sm"
              rounded="pill"
            >
              {{ criteriaSet.state === 'active' ? 'Active' : 'Inactive' }}
            </BaseBadge>
          </div>
          <div class="kv-item">
            <span class="kv-label">Rated Leaves</span>
            <span class="kv-value tabular-nums">{{ ratedLeavesMetricValue }}</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Leaf Weight Total</span>
            <span class="kv-value kv-strong tabular-nums">
              {{ stats.leafWeightTotal.toFixed(2) }}%
            </span>
          </div>
          <div class="kv-item kv-span-full">
            <span class="kv-label">Description</span>
            <span class="kv-value">{{ stripRichHtml(criteriaSet.description) || '—' }}</span>
          </div>
        </div>
      </section>

      <!-- Criteria Hierarchy -->
      <AppDataTable
        class="lines-table"
        title="Criteria"
        subtitle="Only leaf criteria are rated; parent group headers organize sub-criteria without double-counting weights."
        :showSearch="false"
        :showFilter="false"
        :showSort="false"
        :showColumns="false"
        :showRefresh="false"
        :showFullscreen="false"
        :showPagination="false"
        :totalEntries="visibleCriteria.length"
        cellDensity="compact"
        headerColor="gray"
      >
        <template v-if="leafWeightAlert" #pre-table>
          <div class="table-notice">
            <BaseAlert
              type="subtle"
              status="warning"
              :title="leafWeightAlert.title"
              :description="leafWeightAlert.description"
            />
          </div>
        </template>

        <table class="erp-table">
          <thead>
            <tr>
              <th class="th-lead">Criterion</th>
              <th>Competency</th>
              <th>Rating Role</th>
              <th>Weight (%)</th>
              <th>Description</th>
              <th>State</th>
              <th class="th-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="visibleCriteria.length === 0">
              <td colspan="7" class="empty-cell">No criteria defined in this set yet.</td>
            </tr>
            <tr v-for="crit in visibleCriteria" :key="crit.id">
              <td class="td-lead">
                <HierarchyLeadCell
                  :display-text="crit.name"
                  :editable="false"
                  :is-child="crit.parent_id !== null"
                  :is-group-header="hasChildHierarchyRows(crit.id, activeCriteria)"
                  group-hint="Group header — only sub-criteria are rated"
                />
              </td>
              <td>
                {{ crit.competency_lookup_value_id ? getCompetencyLabel(crit.competency_lookup_value_id) : '—' }}
              </td>
              <td>
                {{ hasChildHierarchyRows(crit.id, activeCriteria) ? 'Group Header' : 'Rated Leaf' }}
              </td>
              <td class="tabular-nums">{{ crit.weight_percent.toFixed(2) }}%</td>
              <td>
                <span class="cell-line cell-line--description" :title="crit.description || undefined">
                  {{ crit.description || '—' }}
                </span>
              </td>
              <td>
                <BaseBadge
                  :color="crit.state === 'active' ? 'success' : 'gray'"
                  size="sm"
                  rounded="pill"
                >
                  {{ crit.state === 'active' ? 'Active' : 'Inactive' }}
                </BaseBadge>
              </td>
              <td class="td-actions" @click.stop>
                <BaseDropdownMenu
                  :items="getCriterionRowActionItems(crit)"
                  align="right"
                  minWidth="184px"
                >
                  <template #trigger="{ toggle }">
                    <button
                      type="button"
                      class="btn-action-dots"
                      :aria-label="`Actions for ${crit.name}`"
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
      </AppDataTable>

      <ActivityLogSection :entries="activityLogs" />

      <!-- Compact Modal: `Add Criterion` / `Edit Criterion` -->
      <QuickCreateModal
        v-model:show="showCriterionModal"
        :title="
          editingCriterionId !== null
            ? `Edit Criterion — ${criteriaSet.name}`
            : `Add Criterion — ${criteriaSet.name}`
        "
        save-label="Save"
        :show-expand-button="false"
        width="md"
        @save="handleSaveCriterion"
      >
        <div class="modal-form-stack">
          <div class="modal-grid-2">
            <FormSelect
              v-model="criterionForm.parent_id"
              label="Parent Criterion"
              placeholder="Select Criterion"
              :options="modalParentCriterionOptions"
              :clearable="true"
              :disabled="editingCriterionIsGroupHeader"
              :hint="
                editingCriterionIsGroupHeader
                  ? 'Group headers with sub-criteria stay top-level'
                  : 'Leave blank for a top-level criterion'
              "
              :teleport="true"
            />
            <FormSelect
              v-model="criterionForm.competency_lookup_value_id"
              label="Competency"
              placeholder="Select Competency"
              :options="competencyCatalogOptions"
              :clearable="true"
              :teleport="true"
            />
            <FormInput
              v-model="criterionForm.name"
              label="Criterion Name"
              placeholder=""
              required
              :error="criterionErrors.name"
              @update:model-value="clearCriterionError('name')"
            />
            <FormInput
              v-model="criterionForm.weight_percent"
              type="number"
              :min="0.01"
              :max="100"
              :step="1"
              label="Weight (%)"
              placeholder=""
              :required="!editingCriterionIsGroupHeader"
              :disabled="editingCriterionIsGroupHeader"
              :hint="
                editingCriterionIsGroupHeader
                  ? 'Auto-rolled-up from active sub-criteria'
                  : ''
              "
              :error="criterionErrors.weight_percent"
              @update:model-value="clearCriterionError('weight_percent')"
            />
          </div>
          <FormTextarea
            v-model="criterionForm.description"
            label="Description"
            placeholder=""
            :rows="3"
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

.section-title {
  margin: 0;
  font-size: var(--qmt-font-size-md);
  font-weight: 600;
  line-height: 20px;
  color: var(--alias-color-text-secondary);
}

/* A detail view has no table tools, so the empty toolbar row is dropped. */
.lines-table :deep(.toolbar-wrapper) {
  display: none;
}

.table-notice {
  padding: 0 24px 16px;
}

.cell-line {
  display: block;
  max-width: var(--cell-line-max, 220px);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cell-line--description {
  --cell-line-max: 360px;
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

.kv-span-full {
  grid-column: 1 / -1;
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
