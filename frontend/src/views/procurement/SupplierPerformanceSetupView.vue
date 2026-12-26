<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  Plus, Sliders, Award, MoreVertical, Edit2, Check, X, Trash2
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import AppDataTable, { type ColumnDef, type SortOption } from '../../components/common/tables/AppDataTable.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import BaseTabs, { type BaseTabItem } from '../../components/common/navigation/BaseTabs.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import TableFloatingBar from '../../components/common/tables/TableFloatingBar.vue';
import { useToast } from '../../composables/useToast';
import { useStatusTransitionModal } from '../../composables/useStatusTransitionModal';

const { openStateModal } = useStatusTransitionModal();
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import { formatDisplayDate } from '../../utils/dateFormat';
import { getEntityLabel } from './purchaseRequisitionData';
import {
  supplierKpiGroupsStore,
  supplierKpiGroupLinesStore,
  ratingBandsStore,
  type SupplierKpiGroupRecord,
  type RatingBandRecord,
  scorecardGradeOptions,
  performanceCategoryOptions,
  getPerformanceCategoryLabel,
  getKpiGroupLines,
  getKpiGroupTotalWeight,
  getKpiGroupAssignedSupplierCount,
  getScorecardGradeLabel,
  getScorecardGradeColor
} from './supplierPerformanceData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();
const { confirmDelete, confirmActivate, confirmDeactivate } = useConfirmDelete();

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Performance Setup' }];

type SetupTabKey = 'criteria' | 'bands';
const activeTab = ref<SetupTabKey>(route.query.tab === 'bands' ? 'bands' : 'criteria');

watch(
  () => route.query.tab,
  (tab) => {
    if (tab === 'bands' || tab === 'criteria') activeTab.value = tab;
  }
);

const setupTabs: BaseTabItem<SetupTabKey>[] = [
  { id: 'criteria', label: 'KPI Groups', icon: Sliders },
  { id: 'bands', label: 'Rating Bands', icon: Award }
];

// ─── Per-Group Validation Health Badges ──────────────────────────────────────
// Schema #11 CHECK: weights per supplier_kpi_group_id total 100
const kpiScopeHealth = computed(() => {
  const activeGroups = supplierKpiGroupsStore.value.filter((g) => g.state === 'active');
  if (activeGroups.length === 0) {
    return { valid: false, label: 'No Active KPI Groups', color: 'warning' as const };
  }
  const unbalanced = activeGroups.filter((g) => Math.abs(getKpiGroupTotalWeight(g.id) - 100) >= 0.001);
  if (unbalanced.length === 0) {
    return {
      valid: true,
      label:
        activeGroups.length === 1
          ? '1 KPI Group Balanced (100%)'
          : `${activeGroups.length} KPI Groups Balanced (100%)`,
      color: 'success' as const
    };
  }
  return {
    valid: false,
    label:
      unbalanced.length === 1
        ? `${unbalanced[0].name}: ${getKpiGroupTotalWeight(unbalanced[0].id)}% (Must Equal 100%)`
        : `${unbalanced.length} KPI Groups Need Rebalancing`,
    color: 'warning' as const
  };
});

// Schema #11 CHECK: bands in force per (entity_id, effective_from) cover 0..100 without overlap
const bandScopeHealth = computed(() => {
  const scopes = new Map<string, RatingBandRecord[]>();
  for (const b of ratingBandsStore.value) {
    if (b.state !== 'active') continue;
    const key = `${b.entity_id}::${b.effective_from}`;
    const list = scopes.get(key) ?? [];
    list.push(b);
    scopes.set(key, list);
  }
  if (scopes.size === 0) {
    return { valid: false, label: 'No Active Rating Bands', color: 'warning' as const };
  }
  let invalidCount = 0;
  for (const list of scopes.values()) {
    const sorted = list.slice().sort((a, b) => a.minimum_score - b.minimum_score);
    let ok =
      Math.abs(sorted[0].minimum_score - 0) <= 0.001 &&
      Math.abs(sorted[sorted.length - 1].maximum_score - 100) <= 0.001;
    for (let i = 1; ok && i < sorted.length; i++) {
      if (sorted[i - 1].maximum_score >= sorted[i].minimum_score) ok = false;
      if (sorted[i].minimum_score - sorted[i - 1].maximum_score > 0.05) ok = false;
    }
    if (!ok) invalidCount += 1;
  }
  if (invalidCount === 0) {
    return {
      valid: true,
      label: scopes.size === 1 ? 'Rating Bands Covered: 0–100' : `${scopes.size} Rating Band Sets Covered (0–100)`,
      color: 'success' as const
    };
  }
  return {
    valid: false,
    label: `${invalidCount} Rating Band Set Has Gap / Overlap`,
    color: 'warning' as const
  };
});

// ─── Tab 1: KPI Groups State (SupplierKpiGroup) ──────────────────────────────
const searchCriteria = ref('');
const filterCriteriaCategory = ref('');
const filterCriteriaState = ref('');
const sortCriteria = ref('name');
const sortCriteriaOrder = ref<'asc' | 'desc'>('asc');
const criteriaPage = ref(1);
const criteriaPerPage = ref(10);
const selectedCriteriaIds = ref<number[]>([]);

const criteriaSortOptions: SortOption[] = [
  { key: 'name', label: 'Group Name' },
  { key: 'code', label: 'Group Code' },
  { key: 'suppliers', label: 'Assigned Suppliers' }
];

const criteriaColumns = ref<ColumnDef[]>([
  { key: 'name', label: 'KPI Group Name', visible: true, sortable: true, hideable: false },
  { key: 'category', label: 'Recommended Category', visible: true, sortable: false },
  { key: 'lines', label: 'KPIs & Weight', visible: true, sortable: false },
  { key: 'suppliers', label: 'Assigned Suppliers', visible: true, sortable: true },
  { key: 'default', label: 'Assignment Mode', visible: true, sortable: false },
  { key: 'effective', label: 'Effective Window', visible: true, sortable: false },
  { key: 'state', label: 'State', visible: true, sortable: false },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false }
]);

const isCriteriaColVisible = (key: string) =>
  criteriaColumns.value.find((c) => c.key === key)?.visible !== false;

const handleToggleCriteriaCol = (key: string) => {
  const col = criteriaColumns.value.find((c) => c.key === key);
  if (col && col.hideable !== false) col.visible = !col.visible;
};

const activeCriteriaFilterCount = computed(() => {
  let c = 0;
  if (filterCriteriaCategory.value) c += 1;
  if (filterCriteriaState.value) c += 1;
  return c;
});

const resetCriteriaFilters = () => {
  filterCriteriaCategory.value = '';
  filterCriteriaState.value = '';
  criteriaPage.value = 1;
};

const filteredCriteria = computed(() => {
  const q = searchCriteria.value.trim().toLowerCase();
  let rows = supplierKpiGroupsStore.value.filter((g) => {
    if (filterCriteriaCategory.value === '__default__' && g.procurement_category_id !== null) return false;
    if (
      filterCriteriaCategory.value &&
      filterCriteriaCategory.value !== '__default__' &&
      g.procurement_category_id !== filterCriteriaCategory.value
    ) {
      return false;
    }
    if (filterCriteriaState.value && g.state !== filterCriteriaState.value) return false;
    if (!q) return true;
    return (
      g.code.toLowerCase().includes(q) ||
      g.name.toLowerCase().includes(q) ||
      g.description.toLowerCase().includes(q) ||
      getPerformanceCategoryLabel(g.procurement_category_id).toLowerCase().includes(q)
    );
  });

  rows = rows.slice().sort((a, b) => {
    let cmp = 0;
    if (sortCriteria.value === 'code') cmp = a.code.localeCompare(b.code);
    else if (sortCriteria.value === 'suppliers') {
      cmp = getKpiGroupAssignedSupplierCount(a.id) - getKpiGroupAssignedSupplierCount(b.id);
    } else cmp = a.name.localeCompare(b.name);
    return sortCriteriaOrder.value === 'asc' ? cmp : -cmp;
  });
  return rows;
});

const paginatedCriteria = computed(() => {
  const start = (criteriaPage.value - 1) * criteriaPerPage.value;
  return filteredCriteria.value.slice(start, start + criteriaPerPage.value);
});

const isAllCriteriaSelected = computed(
  () =>
    paginatedCriteria.value.length > 0 &&
    paginatedCriteria.value.every((c) => selectedCriteriaIds.value.includes(c.id))
);

const toggleSelectAllCriteria = (checked: boolean) => {
  if (checked) {
    selectedCriteriaIds.value = Array.from(
      new Set([...selectedCriteriaIds.value, ...paginatedCriteria.value.map((c) => c.id)])
    );
  } else {
    const pageSet = new Set(paginatedCriteria.value.map((c) => c.id));
    selectedCriteriaIds.value = selectedCriteriaIds.value.filter((id) => !pageSet.has(id));
  }
};

const toggleSelectCriteria = (id: number, checked: boolean) => {
  if (checked) {
    if (!selectedCriteriaIds.value.includes(id)) selectedCriteriaIds.value.push(id);
  } else {
    selectedCriteriaIds.value = selectedCriteriaIds.value.filter((x) => x !== id);
  }
};

// ─── Tab 2: Rating Bands State ───────────────────────────────────────────────
const searchBands = ref('');
const filterBandGrade = ref('');
const filterBandImprovement = ref('');
const filterBandState = ref('');
const sortBands = ref('minimum_score');
const sortBandsOrder = ref<'asc' | 'desc'>('desc');
const bandPage = ref(1);
const bandPerPage = ref(10);
const selectedBandIds = ref<number[]>([]);

const bandSortOptions: SortOption[] = [
  { key: 'minimum_score', label: 'Minimum Score' },
  { key: 'maximum_score', label: 'Maximum Score' },
  { key: 'grade', label: 'Grade' }
];

const bandColumns = ref<ColumnDef[]>([
  { key: 'grade', label: 'Rating Grade', visible: true, sortable: true, hideable: false },
  { key: 'range', label: 'Score Range', visible: true, sortable: true },
  { key: 'consequence', label: 'Consequence', visible: true, sortable: false },
  { key: 'improvement', label: 'Requires Improvement Action', visible: true, sortable: false },
  { key: 'effective', label: 'Effective Window', visible: true, sortable: false },
  { key: 'state', label: 'State', visible: true, sortable: false },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false }
]);

const isBandColVisible = (key: string) =>
  bandColumns.value.find((c) => c.key === key)?.visible !== false;

const handleToggleBandCol = (key: string) => {
  const col = bandColumns.value.find((c) => c.key === key);
  if (col && col.hideable !== false) col.visible = !col.visible;
};

const activeBandFilterCount = computed(() => {
  let c = 0;
  if (filterBandGrade.value) c += 1;
  if (filterBandImprovement.value) c += 1;
  if (filterBandState.value) c += 1;
  return c;
});

const resetBandFilters = () => {
  filterBandGrade.value = '';
  filterBandImprovement.value = '';
  filterBandState.value = '';
  bandPage.value = 1;
};

const filteredBands = computed(() => {
  const q = searchBands.value.trim().toLowerCase();
  let rows = ratingBandsStore.value.filter((b) => {
    if (filterBandGrade.value && b.grade_lookup_value_id !== filterBandGrade.value) return false;
    if (filterBandImprovement.value === 'yes' && !b.requires_improvement_action) return false;
    if (filterBandImprovement.value === 'no' && b.requires_improvement_action) return false;
    if (filterBandState.value && b.state !== filterBandState.value) return false;
    if (!q) return true;
    return (
      getScorecardGradeLabel(b.grade_lookup_value_id).toLowerCase().includes(q) ||
      b.consequence.toLowerCase().includes(q)
    );
  });

  rows = rows.slice().sort((a, b) => {
    let cmp = 0;
    if (sortBands.value === 'maximum_score') cmp = a.maximum_score - b.maximum_score;
    else if (sortBands.value === 'grade') cmp = a.grade_lookup_value_id.localeCompare(b.grade_lookup_value_id);
    else cmp = a.minimum_score - b.minimum_score;
    return sortBandsOrder.value === 'asc' ? cmp : -cmp;
  });
  return rows;
});

const paginatedBands = computed(() => {
  const start = (bandPage.value - 1) * bandPerPage.value;
  return filteredBands.value.slice(start, start + bandPerPage.value);
});

const isAllBandsSelected = computed(
  () =>
    paginatedBands.value.length > 0 &&
    paginatedBands.value.every((b) => selectedBandIds.value.includes(b.id))
);

const toggleSelectAllBands = (checked: boolean) => {
  if (checked) {
    selectedBandIds.value = Array.from(
      new Set([...selectedBandIds.value, ...paginatedBands.value.map((b) => b.id)])
    );
  } else {
    const pageSet = new Set(paginatedBands.value.map((b) => b.id));
    selectedBandIds.value = selectedBandIds.value.filter((id) => !pageSet.has(id));
  }
};

const toggleSelectBand = (id: number, checked: boolean) => {
  if (checked) {
    if (!selectedBandIds.value.includes(id)) selectedBandIds.value.push(id);
  } else {
    selectedBandIds.value = selectedBandIds.value.filter((x) => x !== id);
  }
};

// ─── Bulk Actions (TableFloatingBar) ─────────────────────────────────────────
const activeSetupSelectedCount = computed(() =>
  activeTab.value === 'criteria' ? selectedCriteriaIds.value.length : selectedBandIds.value.length
);

const activeSetupTotalCount = computed(() =>
  activeTab.value === 'criteria' ? filteredCriteria.value.length : filteredBands.value.length
);

const clearActiveSetupSelection = () => {
  if (activeTab.value === 'criteria') selectedCriteriaIds.value = [];
  else selectedBandIds.value = [];
};

const selectAllActiveSetup = () => {
  if (activeTab.value === 'criteria') {
    selectedCriteriaIds.value = filteredCriteria.value.map((c) => c.id);
  } else {
    selectedBandIds.value = filteredBands.value.map((b) => b.id);
  }
};

const handleBulkSetSetupState = async (state: 'active' | 'inactive') => {
  const confirmFn = state === 'inactive' ? confirmDeactivate : confirmActivate;
  if (activeTab.value === 'criteria') {
    const count = selectedCriteriaIds.value.length;
    if (count === 0) return;
    const single = count === 1 ? supplierKpiGroupsStore.value.find((g) => g.id === selectedCriteriaIds.value[0]) : undefined;
    const ok = await confirmFn({
      entityType: count === 1 ? 'KPI Group' : 'KPI Groups',
      entityName: single ? `${single.name} (${single.code})` : `${count} selected KPI groups`,
      count
    });
    if (!ok) return;
    const ids = new Set(selectedCriteriaIds.value);
    supplierKpiGroupsStore.value.forEach((g) => {
      if (ids.has(g.id)) g.state = state;
    });
    toast.success(`${ids.size} KPI group${ids.size === 1 ? '' : 's'} marked ${state}.`);
    selectedCriteriaIds.value = [];
  } else {
    const count = selectedBandIds.value.length;
    if (count === 0) return;
    const single = count === 1 ? ratingBandsStore.value.find((b) => b.id === selectedBandIds.value[0]) : undefined;
    const ok = await confirmFn({
      entityType: count === 1 ? 'Rating Band' : 'Rating Bands',
      entityName: single
        ? `${getScorecardGradeLabel(single.grade_lookup_value_id)} (${single.minimum_score}–${single.maximum_score}%)`
        : `${count} selected rating bands`,
      count
    });
    if (!ok) return;
    const ids = new Set(selectedBandIds.value);
    ratingBandsStore.value.forEach((b) => {
      if (ids.has(b.id)) b.state = state;
    });
    toast.success(`${ids.size} rating band${ids.size === 1 ? '' : 's'} marked ${state}.`);
    selectedBandIds.value = [];
  }
};

const handleBulkDeleteSetup = async () => {
  if (activeTab.value === 'criteria') {
    const deletable = supplierKpiGroupsStore.value.filter(
      (g) =>
        selectedCriteriaIds.value.includes(g.id) &&
        !g.is_default &&
        getKpiGroupAssignedSupplierCount(g.id) === 0
    );
    if (deletable.length === 0) {
      toast.warning('Selected KPI groups are default or assigned to suppliers and cannot be deleted.');
      return;
    }
    const ok = await confirmDelete({
      entityType: deletable.length === 1 ? 'KPI Group' : 'KPI Groups',
      entityName:
        deletable.length === 1
          ? `${deletable[0].name} (${deletable[0].code})`
          : `${deletable.length} selected KPI groups`,
      count: deletable.length
    });
    if (!ok) return;
    const delSet = new Set(deletable.map((g) => g.id));
    const skipped = selectedCriteriaIds.value.length - deletable.length;
    supplierKpiGroupsStore.value = supplierKpiGroupsStore.value.filter((g) => !delSet.has(g.id));
    supplierKpiGroupLinesStore.value = supplierKpiGroupLinesStore.value.filter(
      (l) => !delSet.has(l.supplier_kpi_group_id)
    );
    selectedCriteriaIds.value = [];
    toast.success(
      skipped > 0
        ? `Deleted ${deletable.length} KPI group(s). ${skipped} protected group(s) skipped.`
        : `Deleted ${deletable.length} KPI group(s).`
    );
  } else {
    const count = selectedBandIds.value.length;
    if (count === 0) return;
    const single = count === 1 ? ratingBandsStore.value.find((b) => b.id === selectedBandIds.value[0]) : undefined;
    const ok = await confirmDelete({
      entityType: count === 1 ? 'Rating Band' : 'Rating Bands',
      entityName: single
        ? `${getScorecardGradeLabel(single.grade_lookup_value_id)} (${single.minimum_score}–${single.maximum_score}%)`
        : `${count} selected rating bands`,
      count
    });
    if (!ok) return;
    const delSet = new Set(selectedBandIds.value);
    ratingBandsStore.value = ratingBandsStore.value.filter((b) => !delSet.has(b.id));
    selectedBandIds.value = [];
    toast.success(`Deleted ${count} rating band(s).`);
  }
};

// ─── Navigation to Atomic Set Editors ────────────────────────────────────────
const openCreateCriteriaSet = () => {
  router.push('/procurement/performance-setup/criteria/create');
};

const openEditCriteriaSet = (row: SupplierKpiGroupRecord) => {
  router.push({
    path: '/procurement/performance-setup/criteria/edit',
    query: { groupId: String(row.id) }
  });
};

const openCreateBandSet = () => {
  router.push('/procurement/performance-setup/bands/create');
};

const openEditBandSet = (row: RatingBandRecord) => {
  router.push({
    path: '/procurement/performance-setup/bands/edit',
    query: {
      entity_id: row.entity_id,
      effective_from: row.effective_from
    }
  });
};

const getCriterionActions = (row: SupplierKpiGroupRecord): DropdownMenuItem[] => [
  {
    key: 'edit-group',
    label: 'Edit',
    icon: Edit2,
    onClick: () => openEditCriteriaSet(row)
  },
  {
    key: 'set-default',
    label: 'Set Default',
    icon: Check,
    disabled: row.is_default || row.state !== 'active',
    onClick: () => {
      supplierKpiGroupsStore.value.forEach((g) => {
        if (g.entity_id === row.entity_id) g.is_default = g.id === row.id;
      });
      toast.success(`${row.name} is now the default KPI Group.`);
    }
  },
  {
    key: 'toggle',
    label: row.state === 'active' ? 'Deactivate' : 'Activate',
    icon: row.state === 'active' ? X : Check,
    onClick: async () => {
      const nextState = row.state === 'active' ? 'inactive' : 'active';
      const ok = await (nextState === 'inactive' ? confirmDeactivate : confirmActivate)({
        entityType: 'KPI Group',
        entityName: `${row.name} (${row.code})`
      });
      if (!ok) return;
      row.state = nextState;
      toast.success(`${row.code} marked ${row.state}.`);
    }
  },
  { key: 'div', divider: true },
  {
    key: 'delete',
    label: 'Delete',
    icon: Trash2,
    destructive: true,
    disabled: row.is_default || getKpiGroupAssignedSupplierCount(row.id) > 0,
    onClick: async () => {
      const ok = await confirmDelete({
        entityType: 'KPI Group',
        entityName: `${row.name} (${row.code})`
      });
      if (!ok) return;
      supplierKpiGroupsStore.value = supplierKpiGroupsStore.value.filter((g) => g.id !== row.id);
      supplierKpiGroupLinesStore.value = supplierKpiGroupLinesStore.value.filter(
        (l) => l.supplier_kpi_group_id !== row.id
      );
      toast.success(`${row.code} deleted.`);
    }
  }
];

const getBandActions = (row: RatingBandRecord): DropdownMenuItem[] => [
  {
    key: 'edit-set',
    label: 'Edit',
    icon: Edit2,
    onClick: () => openEditBandSet(row)
  },
  {
    key: 'toggle',
    label: row.state === 'active' ? 'Deactivate' : 'Activate',
    icon: row.state === 'active' ? X : Check,
    onClick: async () => {
      const nextState = row.state === 'active' ? 'inactive' : 'active';
      const ok = await (nextState === 'inactive' ? confirmDeactivate : confirmActivate)({
        entityType: 'Rating Band',
        entityName: `${getScorecardGradeLabel(row.grade_lookup_value_id)} (${row.minimum_score}–${row.maximum_score}%)`
      });
      if (!ok) return;
      row.state = nextState;
      toast.success(`Band marked ${row.state}.`);
    }
  },
  { key: 'div', divider: true },
  {
    key: 'delete',
    label: 'Delete',
    icon: Trash2,
    destructive: true,
    onClick: async () => {
      const ok = await confirmDelete({
        entityType: 'Rating Band',
        entityName: `${getScorecardGradeLabel(row.grade_lookup_value_id)} (${row.minimum_score}–${row.maximum_score}%)`
      });
      if (!ok) return;
      ratingBandsStore.value = ratingBandsStore.value.filter((b) => b.id !== row.id);
      toast.success('Rating band deleted.');
    }
  }
];

const categoryFilterOptions = [
  { value: '', label: 'All Scopes' },
  { value: '__default__', label: 'All Spend (Default)' },
  ...performanceCategoryOptions.filter((o) => o.value !== '')
];
</script>

<template>
  <div class="performance-setup-page">
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />

    <!-- Top Header Card -->
    <div class="setup-top-card">
      <div class="header-main-row">
        <div>
          <h1 class="page-title">Performance Setup</h1>
          <p class="page-subtitle">
            Manage named 100% KPI Groups assigned to suppliers and 0–100 score rating band sets.
          </p>
        </div>
        <BaseBadge
          size="sm"
          :color="activeTab === 'criteria' ? kpiScopeHealth.color : bandScopeHealth.color"
        >
          {{ activeTab === 'criteria' ? kpiScopeHealth.label : bandScopeHealth.label }}
        </BaseBadge>
      </div>

      <BaseTabs v-model="activeTab" :tabs="setupTabs" type="rounded" size="sm" />
    </div>

    <!-- TAB 1: KPI GROUPS (SupplierKpiGroup + SupplierKpiGroupLine) -->
    <AppDataTable
      v-if="activeTab === 'criteria'"
      title="Supplier KPI Groups"
      subtitle="Each KPI Group is a self-contained 100% set of KPI lines assigned to suppliers so scorecards always load the exact right KPIs."
      v-model:searchQuery="searchCriteria"
      searchPlaceholder="Search group..."
      :showSearch="true"
      :showFilter="true"
      :filterCount="activeCriteriaFilterCount"
      :showSort="true"
      :sortOptions="criteriaSortOptions"
      v-model:currentSort="sortCriteria"
      v-model:sortOrder="sortCriteriaOrder"
      :showColumns="true"
      :columns="criteriaColumns"
      :showFullscreen="true"
      :totalEntries="filteredCriteria.length"
      :showPagination="true"
      v-model:currentPage="criteriaPage"
      v-model:perPage="criteriaPerPage"
      @toggleColumn="handleToggleCriteriaCol"
      @resetFilter="resetCriteriaFilters"
    >
      <template #actions>
        <AppButton variant="primary" size="md" @click="openCreateCriteriaSet">
          <template #icon-left><Plus :size="15" /></template>
          Create KPI Group
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect
            v-model="filterCriteriaCategory"
            label="Recommended Category"
            :options="categoryFilterOptions"
            placeholder="Select Category"
            clearable
          />
          <FormSelect
            v-model="filterCriteriaState"
            label="State"
            :options="[
              { value: '', label: 'All States' },
              { value: 'active', label: 'Active' },
              { value: 'inactive', label: 'Inactive' }
            ]"
            placeholder="Select State"
            clearable
          />
        </div>
        <div v-if="activeCriteriaFilterCount > 0" class="filter-panel-footer">
          <AppButton variant="outline" size="md" @click="resetCriteriaFilters">
            Reset Filters
          </AppButton>
        </div>
      </template>

      <table class="erp-table">
        <thead>
          <tr>
            <th class="th-checkbox">
              <FormCheckbox size="sm"
                  :modelValue="isAllCriteriaSelected"
                  @update:modelValue="(v) => toggleSelectAllCriteria(Boolean(v))"
                />
            </th>
            <th class="th-row-num">#</th>
            <th class="th-lead">
              <div class="lead-cell-wrap">

                <span>KPI Group Name</span>
              </div>
            </th>
            <th v-if="isCriteriaColVisible('category')">Recommended Category</th>
            <th v-if="isCriteriaColVisible('lines')">KPIs</th>
            <th v-if="isCriteriaColVisible('suppliers')">Assigned Suppliers</th>
            <th v-if="isCriteriaColVisible('default')">Assignment Mode</th>
            <th v-if="isCriteriaColVisible('effective')">Effective Window</th>
            <th v-if="isCriteriaColVisible('state')">State</th>
            <th v-if="isCriteriaColVisible('actions')" class="th-actions">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="(item, _rowIdx) in paginatedCriteria"
            :key="item.id"
            class="erp-row"
            :class="{ 'row-selected': selectedCriteriaIds.includes(item.id) }"
            style="cursor: pointer;"
            @click="openEditCriteriaSet(item)"
          >
            <td class="td-checkbox" @click.stop>
              <FormCheckbox size="sm"
                  :modelValue="selectedCriteriaIds.includes(item.id)"
                  @update:modelValue="(v) => toggleSelectCriteria(item.id, Boolean(v))"
                />
            </td>
            <td class="td-row-num tabular-nums">{{ ((criteriaPage - 1) * criteriaPerPage) + _rowIdx + 1 }}</td>
            <td class="td-lead" @click.stop>
              <div class="lead-cell-wrap">

                <div class="cell-stack" @click="openEditCriteriaSet(item)">
                  <span class="cell-primary">{{ item.name }}</span>
                  <span class="cell-sub">{{ item.code }} • {{ getEntityLabel(item.entity_id) }}</span>
                </div>
              </div>
            </td>
            <td v-if="isCriteriaColVisible('category')">
              <span class="cell-muted">{{ getPerformanceCategoryLabel(item.procurement_category_id) }}</span>
            </td>
            <td v-if="isCriteriaColVisible('lines')">
              <span class="cell-primary">
                {{ getKpiGroupLines(item.id).length }} KPIs ({{ getKpiGroupTotalWeight(item.id) }}%)
              </span>
            </td>
            <td v-if="isCriteriaColVisible('suppliers')">
              <span class="cell-muted">
                {{ getKpiGroupAssignedSupplierCount(item.id) }} supplier{{ getKpiGroupAssignedSupplierCount(item.id) === 1 ? '' : 's' }}
              </span>
            </td>
            <td v-if="isCriteriaColVisible('default')">
              <BaseBadge size="sm" :color="item.is_default ? 'primary' : 'blue'">
                {{ item.is_default ? 'Entity Default' : 'Assigned' }}
              </BaseBadge>
            </td>
            <td v-if="isCriteriaColVisible('effective')">
              <span class="cell-muted">
                {{ formatDisplayDate(item.effective_from) }}{{ item.effective_to ? ` → ${formatDisplayDate(item.effective_to)}` : '' }}
              </span>
            </td>
            <td v-if="isCriteriaColVisible('state')" @click.stop>
              <BaseBadge
                clickable
                size="sm"
                :color="item.state === 'active' ? 'success' : 'gray'"
                @click="openStateModal({
                  entityType: 'Evaluation Criterion',
                  entityName: `${item.name} (${item.code})`,
                  current: item.state,
                  onApply: (next) => { item.state = next; }
                })"
              >
                {{ item.state === 'active' ? 'Active' : 'Inactive' }}
              </BaseBadge>
            </td>
            <td v-if="isCriteriaColVisible('actions')" class="td-actions" @click.stop>
              <BaseDropdownMenu :items="getCriterionActions(item)" minWidth="180px">
                <template #trigger="{ toggle }">
                  <button type="button" class="btn-action-dots" title="Actions" @click.stop="toggle">
                    <MoreVertical :size="18" />
                  </button>
                </template>
              </BaseDropdownMenu>
            </td>
          </tr>
        </tbody>
      </table>
    </AppDataTable>

    <!-- TAB 2: RATING BANDS (SupplierRatingBand) -->
    <AppDataTable
      v-else
      title="Supplier Rating Bands"
      subtitle="Score bands (0–100) mapping overall scorecard scores to grades and mandatory improvement actions. Edit any band's set to adjust thresholds atomically."
      v-model:searchQuery="searchBands"
      searchPlaceholder="Search band..."
      :showSearch="true"
      :showFilter="true"
      :filterCount="activeBandFilterCount"
      :showSort="true"
      :sortOptions="bandSortOptions"
      v-model:currentSort="sortBands"
      v-model:sortOrder="sortBandsOrder"
      :showColumns="true"
      :columns="bandColumns"
      :showFullscreen="true"
      :totalEntries="filteredBands.length"
      :showPagination="true"
      v-model:currentPage="bandPage"
      v-model:perPage="bandPerPage"
      @toggleColumn="handleToggleBandCol"
      @resetFilter="resetBandFilters"
    >
      <template #actions>
        <AppButton variant="primary" size="md" @click="openCreateBandSet">
          <template #icon-left><Plus :size="15" /></template>
          Create Rating Band Set
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect
            v-model="filterBandGrade"
            label="Rating Grade"
            :options="[{ value: '', label: 'All Grades' }, ...scorecardGradeOptions]"
            placeholder="Select Grade"
            clearable
          />
          <FormSelect
            v-model="filterBandImprovement"
            label="Improvement Action"
            :options="[
              { value: '', label: 'All Rules' },
              { value: 'yes', label: 'Requires Action' },
              { value: 'no', label: 'No Action Required' }
            ]"
            placeholder="Select Rule"
            clearable
          />
          <FormSelect
            v-model="filterBandState"
            label="State"
            :options="[
              { value: '', label: 'All States' },
              { value: 'active', label: 'Active' },
              { value: 'inactive', label: 'Inactive' }
            ]"
            placeholder="Select State"
            clearable
          />
        </div>
        <div v-if="activeBandFilterCount > 0" class="filter-panel-footer">
          <AppButton variant="outline" size="md" @click="resetBandFilters">
            Reset Filters
          </AppButton>
        </div>
      </template>

      <table class="erp-table">
        <thead>
          <tr>
            <th class="th-checkbox">
              <FormCheckbox size="sm"
                  :modelValue="isAllBandsSelected"
                  @update:modelValue="(v) => toggleSelectAllBands(Boolean(v))"
                />
            </th>
            <th class="th-row-num">#</th>
            <th class="th-lead">
              <div class="lead-cell-wrap">

                <span>Rating Grade</span>
              </div>
            </th>
            <th v-if="isBandColVisible('range')">Score Range</th>
            <th v-if="isBandColVisible('consequence')">Consequence</th>
            <th v-if="isBandColVisible('improvement')">Requires Improvement Action</th>
            <th v-if="isBandColVisible('effective')">Effective Window</th>
            <th v-if="isBandColVisible('state')">State</th>
            <th v-if="isBandColVisible('actions')" class="th-actions">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(band, _rowIdx) in paginatedBands" :key="band.id" class="erp-row" :class="{ 'row-selected': selectedBandIds.includes(band.id) }">
            <td class="td-checkbox" @click.stop>
              <FormCheckbox size="sm"
                  :modelValue="selectedBandIds.includes(band.id)"
                  @update:modelValue="(v) => toggleSelectBand(band.id, Boolean(v))"
                />
            </td>
            <td class="td-row-num tabular-nums">{{ ((bandPage - 1) * bandPerPage) + _rowIdx + 1 }}</td>
            <td class="td-lead" @click.stop>
              <div class="lead-cell-wrap">

                <BaseBadge size="sm" :color="getScorecardGradeColor(band.grade_lookup_value_id)">
                  {{ getScorecardGradeLabel(band.grade_lookup_value_id) }}
                </BaseBadge>
              </div>
            </td>
            <td v-if="isBandColVisible('range')">
              <span class="cell-primary">{{ band.minimum_score }} – {{ band.maximum_score }}</span>
            </td>
            <td v-if="isBandColVisible('consequence')">
              <span class="cell-muted">{{ band.consequence }}</span>
            </td>
            <td v-if="isBandColVisible('improvement')">
              <BaseBadge v-if="band.requires_improvement_action" size="sm" color="warning">
                Required
              </BaseBadge>
              <span v-else class="cell-muted">No</span>
            </td>
            <td v-if="isBandColVisible('effective')">
              <span class="cell-muted">
                {{ formatDisplayDate(band.effective_from) }}{{ band.effective_to ? ` → ${formatDisplayDate(band.effective_to)}` : '' }}
              </span>
            </td>
            <td v-if="isBandColVisible('state')" @click.stop>
              <BaseBadge
                clickable
                size="sm"
                :color="band.state === 'active' ? 'success' : 'gray'"
                @click="openStateModal({
                  entityType: 'Performance Band',
                  entityName: `${band.grade_lookup_value_id} Band (${band.minimum_score}–${band.maximum_score})`,
                  current: band.state,
                  onApply: (next) => { band.state = next; }
                })"
              >
                {{ band.state === 'active' ? 'Active' : 'Inactive' }}
              </BaseBadge>
            </td>
            <td v-if="isBandColVisible('actions')" class="td-actions">
              <BaseDropdownMenu :items="getBandActions(band)" minWidth="168px">
                <template #trigger="{ toggle }">
                  <button type="button" class="btn-action-dots" title="Actions" @click.stop="toggle">
                    <MoreVertical :size="18" />
                  </button>
                </template>
              </BaseDropdownMenu>
            </td>
          </tr>
        </tbody>
      </table>
    </AppDataTable>

    <TableFloatingBar
      :show="activeSetupSelectedCount > 0"
      :selected-count="activeSetupSelectedCount"
      :total-count="activeSetupTotalCount"
      :show-change-status="false"
      :show-activate="true"
      :show-duplicate="false"
      :show-edit="false"
      :show-export="false"
      @selectAll="selectAllActiveSetup"
      @activate="handleBulkSetSetupState('active')"
      @deactivate="handleBulkSetSetupState('inactive')"
      @delete="handleBulkDeleteSetup"
      @clear="clearActiveSetupSelection"
    />
  </div>
</template>

<style scoped>
.performance-setup-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.setup-top-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 16px;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.header-main-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.page-title {
  margin: 0;
  font-size: var(--qmt-font-size-xl, 18px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.page-subtitle {
  margin: 4px 0 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.filter-panel-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
  padding: 16px;
}

.filter-panel-footer {
  display: flex;
  justify-content: flex-end;
  padding: 10px 16px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background-color: var(--alias-color-background-primary, #fafafa);
}

.erp-table {
  width: 100%;
  border-collapse: collapse;
}

.erp-table thead th {
  height: 44px;
  padding: 0 16px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
  text-align: left;
  white-space: nowrap;
}

.erp-table thead th.th-lead {
  padding-left: 24px;
}

.erp-table thead th.th-actions {
  text-align: center;
  padding-right: 24px;
  width: 80px;
}

.erp-row {
  height: 72px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.erp-row:last-child {
  border-bottom: none;
}

.erp-table tbody td {
  padding: 12px 16px;
  vertical-align: middle;
}

.erp-table tbody td.td-lead {
  padding-left: 24px;
}

.erp-table tbody td.td-actions {
  text-align: center;
  padding-right: 24px;
}

.lead-cell-wrap {
  display: flex;
  align-items: center;
  gap: 12px;
}

.cell-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.cell-primary {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.cell-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.cell-muted {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
}

.btn-action-dots {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: var(--alias-color-text-tertiary, #737373);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  outline: none !important;
  box-shadow: none !important;
  -webkit-tap-highlight-color: transparent !important;
}

.btn-action-dots:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-secondary, #404040);
}
</style>
