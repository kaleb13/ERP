<!--
  HALETA ERP — SUPPLIER KPI GROUP EDITOR (Atomic 100% Weight Group)
  Schema: SupplierKpiGroup [DIST][INH] + SupplierKpiGroupLine [LINE] (Designer 1 - Procurement-v4.sql #11).
  Enforces:
    - UNIQUE (entity_id, code) on SupplierKpiGroup
    - UNIQUE (supplier_kpi_group_id, code) on SupplierKpiGroupLine
    - CHECK (app-level): weights per supplier_kpi_group_id total 100
-->
<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Layers, ListChecks, Building2, ChevronDown, ChevronRight } from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseTabs, { type BaseTabItem } from '../../components/common/navigation/BaseTabs.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import DynamicSubTable, { type DynamicTableColumn } from '../../components/common/tables/DynamicSubTable.vue';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import { fieldProblems, focusProblemTarget, rowTargets, useProblemChecklist, type ChecklistProblem } from '../../composables/useProblemChecklist';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';
import { entityOptions } from './purchaseRequisitionData';
import {
  supplierKpiGroupsStore,
  supplierKpiGroupLinesStore,
  supplierKpiAssignmentsStore,
  criterionSourceOptions,
  performanceCategoryOptions,
  performanceSupplierOptions,
  type CriterionSource,
  getCriterionSourceMeta,
  validateKpiBounds,
  describeKpiRule,
  getKpiGroupById,
  getKpiGroupLines,
  getSupplierAssignedKpiGroup,
  generateKpiGroupCode
} from './supplierPerformanceData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const todayIso = () => new Date().toISOString().split('T')[0];

const isEditMode = computed(() => route.name === 'supplierPerformanceCriteriaSetEdit');
const editGroupId = computed(() => (route.query.groupId ? Number(route.query.groupId) : null));
const existingGroup = computed(() => (editGroupId.value ? getKpiGroupById(editGroupId.value) : null));

interface CriterionRowDraft {
  id: number;
  existingId: number | null;
  code: string;
  name: string;
  source_lookup_value_id: CriterionSource | '';
  weight_percent: number;
  target_value: number | '';
  floor_value: number | '';
  display_order: number;
}

const activeTab = ref<'details' | 'lines' | 'suppliers'>('details');
const isDescriptionOpen = ref(false);

interface AssignedSupplierDraft {
  id: number;
  supplier_id: string;
  supplier_code: string;
  previous_group_label: string;
}

const resolveSupplierPreviousGroup = (supId: string): string => {
  if (!supId) return '—';
  const currentAssignedId = supplierKpiAssignmentsStore.value[supId];
  if (isEditMode.value && existingGroup.value && currentAssignedId === existingGroup.value.id) {
    return `${existingGroup.value.name} (This Group)`;
  }
  const grp = getSupplierAssignedKpiGroup(supId);
  if (!grp) return 'Entity Default';
  return currentAssignedId ? `${grp.name} (${grp.code})` : `${grp.name} (Default)`;
};

const createBlankSupplierRow = (): AssignedSupplierDraft => ({
  id: Date.now() + Math.floor(Math.random() * 10000),
  supplier_id: '',
  supplier_code: '—',
  previous_group_label: '—'
});

const buildInitialSupplierRows = (): AssignedSupplierDraft[] => {
  if (isEditMode.value && existingGroup.value) {
    const gId = existingGroup.value.id;
    const assigned = Object.entries(supplierKpiAssignmentsStore.value)
      .filter(([, assignedId]) => assignedId === gId)
      .map(([supId], idx) => ({
        id: Date.now() + idx + 500,
        supplier_id: supId,
        supplier_code: supId,
        previous_group_label: resolveSupplierPreviousGroup(supId)
      }));
    if (assigned.length > 0) return assigned;
  }
  return [];
};

const scopeForm = ref({
  name: existingGroup.value?.name ?? '',
  description: existingGroup.value?.description ?? '',
  entity_id: existingGroup.value?.entity_id ?? 'ENT-SE',
  procurement_category_id: existingGroup.value?.procurement_category_id ?? '',
  effective_from: existingGroup.value?.effective_from ?? todayIso(),
  effective_to: existingGroup.value?.effective_to ?? '',
  is_default: existingGroup.value?.is_default ?? false
});

const createBlankRow = (order = 1): CriterionRowDraft => ({
  id: Date.now() + Math.floor(Math.random() * 10000),
  existingId: null,
  code: '',
  name: '',
  source_lookup_value_id: 'manual',
  weight_percent: 0,
  target_value: '',
  floor_value: '',
  display_order: order
});

const buildInitialRows = (): CriterionRowDraft[] => {
  if (isEditMode.value && existingGroup.value) {
    const lines = getKpiGroupLines(existingGroup.value.id);
    if (lines.length > 0) {
      return lines.map((c, idx) => ({
        id: c.id,
        existingId: c.id,
        code: c.code,
        name: c.name,
        source_lookup_value_id: c.source_lookup_value_id,
        weight_percent: c.weight_percent,
        target_value: c.target_value ?? '',
        floor_value: c.floor_value ?? '',
        display_order: c.display_order || idx + 1
      }));
    }
  }
  return [];
};

const kpiRows = ref<CriterionRowDraft[]>(buildInitialRows());
const supplierRows = ref<AssignedSupplierDraft[]>(buildInitialSupplierRows());
const isSaved = ref(isEditMode.value);
const errors = ref<Record<string, string>>({});

// Track each row's previous source so switching Data Source auto-fills sensible defaults
// without overwriting user-customized target/floor thresholds.
const previousRowSources = new Map<number, CriterionSource | ''>();
const syncRowSourceTracker = (rows: CriterionRowDraft[]) => {
  previousRowSources.clear();
  for (const r of rows) {
    previousRowSources.set(r.id, r.source_lookup_value_id);
  }
};
syncRowSourceTracker(kpiRows.value);

const applySourceDefaultsToRow = (
  row: CriterionRowDraft,
  prevSource: CriterionSource | '',
  nextSource: CriterionSource | ''
) => {
  if (!nextSource || prevSource === nextSource) return;
  const prevMeta = getCriterionSourceMeta(prevSource || 'manual');
  const nextMeta = getCriterionSourceMeta(nextSource);
  const targetIsDefaultOrBlank =
    row.target_value === '' || row.target_value === null || Number(row.target_value) === prevMeta.defaultTarget;
  const floorIsDefaultOrBlank =
    row.floor_value === '' || row.floor_value === null || Number(row.floor_value) === prevMeta.defaultFloor;

  if (targetIsDefaultOrBlank) row.target_value = nextMeta.defaultTarget;
  if (floorIsDefaultOrBlank) row.floor_value = nextMeta.defaultFloor;
};

const handleModalSourceChange = (row: CriterionRowDraft, nextSource: CriterionSource | '') => {
  const prevSource = row.source_lookup_value_id;
  row.source_lookup_value_id = nextSource;
  applySourceDefaultsToRow(row, prevSource, nextSource);
};

const getRowModalAlertStatus = (row: CriterionRowDraft): 'info' | 'warning' | 'error' => {
  const bounds = validateKpiBounds(row.source_lookup_value_id, row.target_value, row.floor_value);
  if (bounds.error) return 'error';
  if (bounds.warning) return 'warning';
  return 'info';
};

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  captureState: () => ({
    scopeForm: scopeForm.value,
    kpiRows: kpiRows.value,
    supplierRows: supplierRows.value
  }),
  restoreState: (snap) => {
    scopeForm.value = snap.scopeForm;
    syncRowSourceTracker(snap.kpiRows);
    kpiRows.value = snap.kpiRows;
    supplierRows.value = snap.supplierRows;
  },
  onAfterUndo: () => {
    errors.value = {};
  }
});
captureBaseline();

watch(
  kpiRows,
  (rows) => {
    for (const row of rows) {
      const prevSrc = previousRowSources.get(row.id);
      if (prevSrc !== undefined && prevSrc !== row.source_lookup_value_id) {
        applySourceDefaultsToRow(row, prevSrc, row.source_lookup_value_id);
      }
      previousRowSources.set(row.id, row.source_lookup_value_id);
    }
  },
  { deep: true }
);

watch([scopeForm, kpiRows, supplierRows], () => {
  isSaved.value = false;
}, { deep: true });

// Keep readonly supplier metadata synced whenever supplier selection changes
watch(
  supplierRows,
  (rows) => {
    for (const row of rows) {
      const nextCode = row.supplier_id || '—';
      const nextGroup = resolveSupplierPreviousGroup(row.supplier_id);
      if (row.supplier_code !== nextCode) row.supplier_code = nextCode;
      if (row.previous_group_label !== nextGroup) row.previous_group_label = nextGroup;
    }
  },
  { deep: true }
);

const validAssignedSupplierIds = computed(() => {
  const unique = new Set<string>();
  for (const row of supplierRows.value) {
    if (row.supplier_id) unique.add(row.supplier_id);
  }
  return Array.from(unique);
});

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Performance Setup', to: '/procurement/performance-setup?tab=criteria' },
  { label: isEditMode.value ? `Edit ${existingGroup.value?.code ?? 'KPI Group'}` : 'Create KPI Group' }
]);

const formTabs = computed<BaseTabItem<'details' | 'lines' | 'suppliers'>[]>(() => [
  { id: 'details', label: 'KPI Group Details', icon: Layers },
  { id: 'lines', label: 'KPI Lines', icon: ListChecks, count: kpiRows.value.length },
  { id: 'suppliers', label: 'Assigned Suppliers', icon: Building2, count: validAssignedSupplierIds.value.length }
]);

const totalWeight = computed(() => {
  const sum = kpiRows.value.reduce((acc, row) => acc + (Number(row.weight_percent) || 0), 0);
  return Math.round(sum * 100) / 100;
});

const isWeightBalanced = computed(() => Math.abs(totalWeight.value - 100) < 0.001);

const weightAlertStatus = computed<'success' | 'warning' | 'error'>(() => {
  if (isWeightBalanced.value) return 'success';
  if (totalWeight.value > 100) return 'error';
  return 'warning';
});

const weightAlertTitle = computed(() => {
  if (isWeightBalanced.value) return 'KPI Group Weights Balanced';
  if (totalWeight.value > 100) return 'Total Weight Exceeds 100%';
  return 'Group Weights Must Total 100%';
});

const weightAlertDescription = computed(() => {
  const diff = Math.round(Math.abs(100 - totalWeight.value) * 100) / 100;
  if (isWeightBalanced.value) {
    return `All ${kpiRows.value.length} KPI line(s) in this group total 100%. Any supplier assigned this group will always be evaluated on a valid 100% scorecard.`;
  }
  if (totalWeight.value > 100) {
    return `Reduce weights by ${diff}% across the KPI lines below so this group totals exactly 100%.`;
  }
  return `Assign ${diff}% more weight across the KPI lines below before saving this KPI group.`;
});

const kpiColumns = computed<DynamicTableColumn[]>(() => [
  {
    key: 'name',
    label: 'KPI Name',
    type: 'text',
    minWidth: '200px'
  },
  {
    key: 'source_lookup_value_id',
    label: 'Data Source',
    type: 'select',
    options: criterionSourceOptions,
    placeholder: 'Select Source',
    searchable: true,
    minWidth: '190px'
  },
  {
    key: 'weight_percent',
    label: 'Weight (%)',
    type: 'number',
    min: 0,
    max: 100,
    step: 1,
    unit: '%',
    minWidth: '115px'
  },
  {
    key: 'target_value',
    label: 'Target Value',
    type: 'number',
    step: (row) => getCriterionSourceMeta(row.source_lookup_value_id).step,
    unit: (row) => getCriterionSourceMeta(row.source_lookup_value_id).unit,
    tooltipTitle: 'Target Value (100 Points)',
    tooltipDesc:
      'Metric at or past this target earns 100 points. Higher-is-better % KPIs default to 100%; lower-is-better metrics (Price Variance, Claims) default to 0.',
    error: (row) => validateKpiBounds(row.source_lookup_value_id, row.target_value, row.floor_value).error,
    warning: (row) => validateKpiBounds(row.source_lookup_value_id, row.target_value, row.floor_value).warning,
    minWidth: '150px'
  },
  {
    key: 'floor_value',
    label: 'Floor Value',
    type: 'number',
    step: (row) => getCriterionSourceMeta(row.source_lookup_value_id).step,
    unit: (row) => getCriterionSourceMeta(row.source_lookup_value_id).unit,
    tooltipTitle: 'Floor Value (0 Points)',
    tooltipDesc:
      'Metric at or past this floor earns 0 points and flags a breach. Higher-is-better % KPIs default to 0%; lower-is-better metrics have Floor > Target (e.g. 5% max price variance).',
    error: (row) => validateKpiBounds(row.source_lookup_value_id, row.target_value, row.floor_value).error,
    warning: (row) => validateKpiBounds(row.source_lookup_value_id, row.target_value, row.floor_value).warning,
    minWidth: '150px'
  }
]);

const supplierColumns = computed<DynamicTableColumn[]>(() => [
  {
    key: 'supplier_id',
    label: 'Supplier',
    type: 'select',
    options: performanceSupplierOptions,
    unique: true,
    placeholder: 'Select Supplier',
    searchable: true,
    minWidth: '280px'
  },
  {
    key: 'supplier_code',
    label: 'Supplier Code',
    type: 'readonly',
    minWidth: '140px'
  },
  {
    key: 'previous_group_label',
    label: 'Current KPI Group',
    type: 'readonly',
    minWidth: '240px'
  }
]);

const createNewRow = () => createBlankRow(kpiRows.value.length + 1);
const createNewSupplierRow = () => createBlankSupplierRow();

const clearForm = () => {
  scopeForm.value = {
    name: '',
    description: '',
    entity_id: 'ENT-SE',
    procurement_category_id: '',
    effective_from: todayIso(),
    effective_to: '',
    is_default: false
  };
  kpiRows.value = [];
  supplierRows.value = [];
  errors.value = {};
  clearProblems();
  isSaved.value = false;
  toast.info('Form cleared.');
};

const toCode = (name: string, index: number, existingCode?: string) => {
  if (existingCode && existingCode.trim()) return existingCode.trim();
  const base = name
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 10);
  return base || `KPI_${index + 1}`;
};

/** Reads the form only, so the checklist can run it on every edit. */
const collectErrors = () => {
  const e: Record<string, string> = {};
  if (!scopeForm.value.name.trim()) e.name = 'KPI Group name is required.';
  if (!scopeForm.value.entity_id) e.entity_id = 'Entity is required.';
  if (!scopeForm.value.effective_from) e.effective_from = 'Effective From date is required.';
  if (scopeForm.value.effective_to && scopeForm.value.effective_to < scopeForm.value.effective_from) {
    e.effective_to = 'Effective To cannot be earlier than Effective From.';
  }
  return e;
};

const goToTable = (tab: typeof activeTab.value, ...selectors: string[]) => {
  activeTab.value = tab;
  focusProblemTarget(...selectors);
};

/** One problem per incomplete row: names every missing field and leads to the first one. */
const rowProblem = (
  id: string,
  rowName: string,
  checks: [isMissing: boolean, key: string, label: string][],
  go: (key: string) => void
): ChecklistProblem[] => {
  const missing = checks.filter(([isMissing]) => isMissing);
  if (missing.length === 0) return [];
  const labels = missing.map(([, , label]) => label).join(', ').replace(/, ([^,]+)$/, ' and $1');
  return [{ id, text: `${rowName}: enter ${labels}.`, go: () => go(missing[0][1]) }];
};

const collectProblems = (): ChecklistProblem[] => {
  const problems = fieldProblems(collectErrors(), () => (activeTab.value = 'details'));

  if (kpiRows.value.length === 0) {
    problems.push({
      id: 'lines-none',
      text: 'Add at least one KPI line.',
      go: () => goToTable('lines', '[data-problem="lines"]')
    });
  }
  kpiRows.value.forEach((row, idx) => {
    const boundsError = validateKpiBounds(row.source_lookup_value_id, row.target_value, row.floor_value).error;
    problems.push(
      ...rowProblem(
        `line-${row.id}`,
        `KPI line ${idx + 1}`,
        [
          [!row.name.trim(), 'name', 'a KPI name'],
          [!row.source_lookup_value_id, 'source_lookup_value_id', 'a data source'],
          [!(Number(row.weight_percent) > 0), 'weight_percent', 'a weight above 0'],
          [Boolean(boundsError), 'target_value', 'different target and floor values']
        ],
        (key) => goToTable('lines', ...rowTargets('lines', idx, key))
      )
    );
  });
  if (kpiRows.value.length > 0 && !isWeightBalanced.value) {
    problems.push({
      id: 'lines-total',
      text: `KPI line weights total ${totalWeight.value}%, not 100%.`,
      go: () => goToTable('lines', '[data-problem="lines"]')
    });
  }
  supplierRows.value.forEach((row, idx) => {
    problems.push(
      ...rowProblem(
        `supplier-${row.id}`,
        `Assigned supplier ${idx + 1}`,
        [[!row.supplier_id, 'supplier_id', 'a supplier']],
        (key) => goToTable('suppliers', ...rowTargets('suppliers', idx, key))
      )
    );
  });
  return problems;
};

const {
  items: problemItems,
  isOpen: hasProblems,
  check: checkProblems,
  clear: clearProblems,
  goTo: goToProblem
} = useProblemChecklist(collectProblems);

/** An inline error goes away once its field is fixed, in step with the checklist. */
watch(
  scopeForm,
  () => {
    const left = collectErrors();
    errors.value = Object.fromEntries(
      Object.entries(errors.value).filter(([key]) => left[key])
    );
  },
  { deep: true }
);

const handleSave = () => {
  errors.value = collectErrors();
  if (!checkProblems()) {
    if (Object.keys(errors.value).length > 0) activeTab.value = 'details';
    else if (problemItems.value.every((p) => p.id.startsWith('supplier-'))) activeTab.value = 'suppliers';
    else activeTab.value = 'lines';
    return;
  }

  const targetCat = scopeForm.value.procurement_category_id || null;
  const targetEntity = scopeForm.value.entity_id;
  const targetFrom = scopeForm.value.effective_from;
  const targetTo = scopeForm.value.effective_to || null;

  if (scopeForm.value.is_default) {
    supplierKpiGroupsStore.value.forEach((g) => {
      if (g.entity_id === targetEntity) g.is_default = false;
    });
  }

  let groupId: number;
  if (isEditMode.value && existingGroup.value) {
    groupId = existingGroup.value.id;
    Object.assign(existingGroup.value, {
      name: scopeForm.value.name.trim(),
      description: scopeForm.value.description.trim(),
      entity_id: targetEntity,
      procurement_category_id: targetCat,
      effective_from: targetFrom,
      effective_to: targetTo,
      is_default: scopeForm.value.is_default
    });
    supplierKpiGroupLinesStore.value = supplierKpiGroupLinesStore.value.filter(
      (l) => l.supplier_kpi_group_id !== groupId
    );
  } else {
    groupId = Math.max(0, ...supplierKpiGroupsStore.value.map((g) => g.id)) + 1;
    supplierKpiGroupsStore.value.push({
      id: groupId,
      uuid: `skg-${groupId}`,
      code: generateKpiGroupCode(scopeForm.value.name.trim()),
      name: scopeForm.value.name.trim(),
      description: scopeForm.value.description.trim(),
      is_default: scopeForm.value.is_default,
      effective_from: targetFrom,
      effective_to: targetTo,
      procurement_category_id: targetCat,
      entity_id: targetEntity,
      state: 'active'
    });
  }

  let nextLineId = Math.max(0, ...supplierKpiGroupLinesStore.value.map((l) => l.id)) + 1;
  const usedCodes = new Set<string>();

  kpiRows.value.forEach((row, idx) => {
    let code = toCode(row.name, idx, row.code);
    if (usedCodes.has(code)) {
      code = `${code.slice(0, 8)}_${idx + 1}`;
    }
    usedCodes.add(code);

    const id = row.existingId ?? nextLineId++;
    supplierKpiGroupLinesStore.value.push({
      id,
      uuid: `skgl-${id}`,
      supplier_kpi_group_id: groupId,
      code,
      name: row.name.trim(),
      source_lookup_value_id: row.source_lookup_value_id as CriterionSource,
      weight_percent: Number(row.weight_percent),
      target_value: row.target_value === '' || row.target_value === null ? null : Number(row.target_value),
      floor_value: row.floor_value === '' || row.floor_value === null ? null : Number(row.floor_value),
      display_order: idx + 1,
      state: 'active'
    });
  });

  // Sync Supplier → KPI Group assignments (SupplierQualification.supplier_kpi_group_id)
  const selectedIds = validAssignedSupplierIds.value;
  const selectedSet = new Set(selectedIds);
  for (const [supId, assignedGroupId] of Object.entries(supplierKpiAssignmentsStore.value)) {
    if (assignedGroupId === groupId && !selectedSet.has(supId)) {
      delete supplierKpiAssignmentsStore.value[supId];
    }
  }
  selectedIds.forEach((supId) => {
    supplierKpiAssignmentsStore.value[supId] = groupId;
  });

  isSaved.value = true;
  const assignedCount = selectedIds.length;
  toast.success(
    isEditMode.value
      ? `KPI Group updated (${kpiRows.value.length} lines · 100%${assignedCount ? ` · ${assignedCount} supplier${assignedCount === 1 ? '' : 's'} assigned` : ''}).`
      : `KPI Group created (${kpiRows.value.length} lines · 100%${assignedCount ? ` · ${assignedCount} supplier${assignedCount === 1 ? '' : 's'} assigned` : ''}).`
  );
  router.push('/procurement/performance-setup?tab=criteria');
};
</script>

<template>
  <div class="create-page">
    <!-- Transparent Canvas Top Bar -->
    <div class="create-header-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <SaveStateBadge :isSaved="isSaved" />
        </template>
      </AppBreadcrumb>
      <div class="header-actions">
        <FormClearUndoButton
          :is-undo="canUndo"
          size="md"
          @clear="clearForm"
          @undo="undoChanges"
        />
        <AppButton variant="primary" size="md" @click="handleSave">
          Save
        </AppButton>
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

    <div class="tabs-row">
      <BaseTabs v-model="activeTab" :tabs="formTabs" type="rounded" :showCount="true" />
    </div>

    <!-- TAB 1: KPI Group Details + Collapsible Rich Text Description -->
    <div v-if="activeTab === 'details'" class="form-stack">
      <!-- Card 1: KPI Group Header (SupplierKpiGroup) -->
      <div class="form-card">
        <div class="form-grid-3">
          <FormEntitySelect
            v-model="scopeForm.entity_id"
            label="Entity"
            placeholder="Select Entity"
            :options="entityOptions"
            :error="errors.entity_id"
            data-problem="entity_id"
            required
          />
          <FormInput
            v-model="scopeForm.name"
            label="KPI Group Name"
            :error="errors.name"
            data-problem="name"
            required
          />
          <FormSelect
            v-model="scopeForm.procurement_category_id"
            label="Recommended Category"
            placeholder="Select Category"
            :options="performanceCategoryOptions"
          />
          <FormInput
            v-model="scopeForm.effective_from"
            type="date"
            label="Effective From"
            :error="errors.effective_from"
            data-problem="effective_from"
            required
          />
          <FormInput
            v-model="scopeForm.effective_to"
            type="date"
            label="Effective To"
            :error="errors.effective_to"
            data-problem="effective_to"
          />
        </div>

        <FormCheckbox
          v-model="scopeForm.is_default"
          label="Entity Default KPI Group"
          description="Fallback 100% KPI group automatically applied when a supplier has no explicit KPI group assigned."
        />
      </div>

      <!-- Card 2: Collapsible Rich Text Description Section -->
      <div class="accordion-card">
        <div
          class="card-accordion-header"
          :class="{ 'is-collapsed': !isDescriptionOpen }"
          @click="isDescriptionOpen = !isDescriptionOpen"
        >
          <span class="card-accordion-title">Description</span>
          <ChevronDown v-if="isDescriptionOpen" :size="16" class="header-chevron" />
          <ChevronRight v-else :size="16" class="header-chevron" />
        </div>
        <div v-show="isDescriptionOpen" class="card-accordion-body">
          <FormRichText
            v-model="scopeForm.description"
            placeholder=""
            :max-length="5000"
          />
        </div>
      </div>
    </div>

    <!-- TAB 2: KPI Lines DynamicSubTable (SupplierKpiGroupLine) -->
    <div v-else-if="activeTab === 'lines'" class="subtable-card" data-problem="lines">
      <div class="subtable-header-row">
        <div class="subtable-heading">
          <h3 class="subtable-title">KPI Criteria Lines</h3>
          <p class="subtable-subtitle">
            Define weighted evaluation criteria, data sources, target benchmarks, and floor thresholds summing to 100%.
          </p>
        </div>
        <div class="subtable-stat-outline">
          <span class="subtable-stat-label">Total Weight</span>
          <span class="subtable-stat-value tabular-nums">{{ totalWeight }}% / 100%</span>
        </div>
      </div>

      <BaseAlert
        v-if="kpiRows.length > 0"
        type="subtle"
        :status="weightAlertStatus"
        :title="weightAlertTitle"
        :description="weightAlertDescription"
      >
        <template #title-badge>
          <BaseBadge size="sm" :color="weightAlertStatus">
            {{ totalWeight }}% / 100%
          </BaseBadge>
        </template>
      </BaseAlert>

      <DynamicSubTable
        v-model="kpiRows"
        :columns="kpiColumns"
        entityName="KPI Line"
        entityNamePlural="KPI Lines"

        :newRowFactory="createNewRow"
      >
        <template #expand-modal="{ row }">
          <div class="modal-grid-2">
            <FormInput v-model="row.name" label="KPI Name" required />
            <FormSelect
              :modelValue="row.source_lookup_value_id"
              label="Data Source"
              placeholder="Select Source"
              :options="criterionSourceOptions"
              searchable
              required
              @update:modelValue="(val) => handleModalSourceChange(row, val)"
            />
            <FormInput
              v-model.number="row.weight_percent"
              type="number"
              label="Weight (%)"
              :min="0"
              :max="100"
              required
            />
            <FormInput
              v-model="row.target_value"
              type="number"
              :step="getCriterionSourceMeta(row.source_lookup_value_id).step"
              :label="`Target Value (${getCriterionSourceMeta(row.source_lookup_value_id).unit})`"
              :hint="getCriterionSourceMeta(row.source_lookup_value_id).targetHint"
              :error="validateKpiBounds(row.source_lookup_value_id, row.target_value, row.floor_value).error"
            />
            <FormInput
              v-model="row.floor_value"
              type="number"
              :step="getCriterionSourceMeta(row.source_lookup_value_id).step"
              :label="`Floor Value (${getCriterionSourceMeta(row.source_lookup_value_id).unit})`"
              :hint="getCriterionSourceMeta(row.source_lookup_value_id).floorHint"
              :error="validateKpiBounds(row.source_lookup_value_id, row.target_value, row.floor_value).error"
            />
          </div>
          <div class="modal-rule-preview">
            <BaseAlert
              type="subtle"
              :status="getRowModalAlertStatus(row)"
              :title="
                validateKpiBounds(row.source_lookup_value_id, row.target_value, row.floor_value).warning ||
                getCriterionSourceMeta(row.source_lookup_value_id).directionLabel
              "
              :description="describeKpiRule(row.source_lookup_value_id, row.target_value, row.floor_value)"
            >
              <template #title-badge>
                <BaseBadge
                  size="sm"
                  :color="getCriterionSourceMeta(row.source_lookup_value_id).direction === 'lower_better' ? 'indigo' : 'blue'"
                >
                  {{ getCriterionSourceMeta(row.source_lookup_value_id).unitLabel }}
                </BaseBadge>
              </template>
            </BaseAlert>
          </div>
        </template>
      </DynamicSubTable>
    </div>

    <!-- TAB 3: Assigned Suppliers DynamicSubTable (SupplierQualification.supplier_kpi_group_id) -->
    <div v-else-if="activeTab === 'suppliers'" class="subtable-card" data-problem="suppliers">
      <div class="subtable-header-row">
        <div class="subtable-heading">
          <h3 class="subtable-title">Assigned Suppliers</h3>
          <p class="subtable-subtitle">
            Link suppliers whose periodic scorecards should automatically inherit this KPI criteria group.
          </p>
        </div>
        <div class="subtable-stat-outline">
          <span class="subtable-stat-label">Assigned</span>
          <span class="subtable-stat-value tabular-nums">{{ validAssignedSupplierIds.length }}</span>
        </div>
      </div>

      <BaseAlert
        type="subtle"
        status="info"
        title="Suppliers Assigned to This KPI Group"
        description="Every supplier listed below is tied to this KPI group so their scorecards automatically load its 100%-balanced KPIs. Selecting a supplier currently in another group will reassign it here upon saving."
      >
        <template #title-badge>
          <BaseBadge size="sm" color="blue">
            {{ validAssignedSupplierIds.length }} {{ validAssignedSupplierIds.length === 1 ? 'Supplier' : 'Suppliers' }}
          </BaseBadge>
        </template>
      </BaseAlert>

      <DynamicSubTable
        v-model="supplierRows"
        :columns="supplierColumns"
        entityName="Supplier"
        entityNamePlural="Suppliers"

        :newRowFactory="createNewSupplierRow"
      >
        <template #expand-modal="{ row, getRowOptions }">
          <div class="modal-grid-2">
            <FormSelect
              v-model="row.supplier_id"
              label="Supplier"
              placeholder="Select Supplier"
              :options="getRowOptions('supplier_id')"
              searchable
              required
            />
            <FormInput
              :model-value="row.previous_group_label"
              label="Current KPI Group"
              :disabled="true"
            />
          </div>
        </template>
      </DynamicSubTable>
    </div>
  </div>
</template>

<style scoped>
.create-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.create-header-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.tabs-row {
  display: flex;
  align-items: center;
}

.form-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.form-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.accordion-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  overflow: hidden;
}

.card-accordion-header {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 4px;
  padding: 16px 24px;
  cursor: pointer;
  user-select: none;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  transition: background-color 0.15s ease;
}

.card-accordion-header.is-collapsed {
  border-bottom: none;
}

.card-accordion-header:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.card-accordion-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.header-chevron {
  color: var(--alias-color-text-tertiary, #737373);
  flex-shrink: 0;
}

.card-accordion-body {
  padding: 20px 24px 24px;
}

.subtable-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.subtable-header-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.subtable-heading {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.subtable-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.subtable-subtitle {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.subtable-stat-outline {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  flex-shrink: 0;
}

.subtable-stat-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.subtable-stat-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  font-variant-numeric: tabular-nums;
}

.form-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px 20px;
}

.modal-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.modal-rule-preview {
  margin-top: 16px;
}

@media (max-width: 820px) {
  .form-grid-3,
  .modal-grid-2 {
    grid-template-columns: 1fr;
  }
}
</style>
