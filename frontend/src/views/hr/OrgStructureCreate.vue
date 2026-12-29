<script setup lang="ts">
import { ref, reactive, computed, onMounted, onUnmounted } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import {
  X,
  GitBranch,
  FolderTree,
  Calendar,
  ChevronDown,
  MoreVertical,
  Save
} from 'lucide-vue-next';
import BaseTabs, { type TabItem } from '../../components/common/navigation/BaseTabs.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import DynamicSubTable, { type DynamicTableColumn, type CatalogItem } from '../../components/common/tables/DynamicSubTable.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import AppBreadcrumb from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import { useToast } from '../../composables/useToast';
import { fieldProblems, useProblemChecklist } from '../../composables/useProblemChecklist';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';

const router = useRouter();
const route = useRoute();
const { toast } = useToast();

// ─── Breadcrumb Navigation ───
const breadcrumbItems = [
  { label: 'Organization Structures', to: '/hr/org-structures' },
  { label: 'Create Org Structure' }
];

// ─── Document State ───
const isSaved = ref(false);
const isUnitPlacementOpen = ref(false);

// ─── Active Tab (BaseTabs Standard Matching Critic Screenshot) ───
type TabId = 'structures' | 'units';
const activeTab = ref<TabId>('structures');

const tabs = computed<TabItem[]>(() => [
  { id: 'structures', label: 'Organization Structures', icon: GitBranch },
  { id: 'units', label: 'Organization Units', icon: FolderTree }
]);

// ─── Master Form State (Schema Lines 968–990 - Zero Manual Code Input) ───
const form = ref({
  name: '',
  entity_id: '',
  structure_state_lookup_value_id: 'active',
  effective_from: new Date().toISOString().split('T')[0],
  effective_to: '',
  description: ''
});

// ─── Master Catalog of Existing Organization Units ───
export interface MasterOrgUnit {
  id: number;
  code: string;
  name: string;
  type: string;
}

const masterOrgUnits: MasterOrgUnit[] = [
  { id: 101, code: 'OU - EXEC', name: 'Executive Board & CEO Office', type: 'Board / Office' },
  { id: 102, code: 'OU - OPS', name: 'Operations Division', type: 'Division' },
  { id: 103, code: 'OU - FIN', name: 'Finance & Corporate Services Division', type: 'Division' },
  { id: 104, code: 'OU - HR', name: 'Human Resources', type: 'Department' },
  { id: 105, code: 'OU - PROC', name: 'Procurement & Logistics Department', type: 'Department' },
  { id: 106, code: 'OU - ACC', name: 'General Accounting & Audit', type: 'Department' },
  { id: 107, code: 'OU - PAY', name: 'Payroll & Statutory Benefits', type: 'Section' },
  { id: 108, code: 'OU - REC', name: 'Talent Acquisition & Onboarding', type: 'Section' },
  { id: 109, code: 'OU - COMM', name: 'Commercial Sales & Business Development', type: 'Division' },
  { id: 110, code: 'OU - EAST', name: 'East Region Operations', type: 'Region' }
];

// ─── Dynamic Child Organization Units (Dynamic Table Rows) ───
export interface StructureUnitRow {
  id: number;
  unit_id: number | null;
  code: string;
  name: string;
  type: string;
}

const unitsList = ref<StructureUnitRow[]>([]);
const selectedUnitIds = ref<number[]>([]);

const orgUnitSelectOptions = computed(() => {
  return masterOrgUnits.map(u => ({
    label: u.name,
    value: u.id,
    group: u.type,
    description: u.code
  }));
});

// ─── Dynamic Sub-Table Specification (Figma Node 5104:71791) ───
const unitTableColumns = computed<DynamicTableColumn[]>(() => [
  {
    key: 'unit_id',
    label: 'Organization Unit',
    type: 'select',
    minWidth: '280px',
    options: orgUnitSelectOptions.value,
    placeholder: 'Select Organization Unit',
    searchable: true,
    tooltipTitle: 'Organization Unit',
    tooltipDesc: 'Select an active organization unit to place in this hierarchical structure.'
  },
  {
    key: 'type',
    label: 'Unit Type',
    minWidth: '200px',
    tooltipTitle: 'Unit Type',
    tooltipDesc: 'Derived classification (Division, Department, Branch, Section) of the unit.'
  }
]);

const orgUnitsCatalog = computed<CatalogItem[]>(() => {
  return masterOrgUnits.map(u => ({
    id: u.id,
    label: `${u.name} (${u.type || 'Unit'})`
  }));
});

const handleAddMultipleUnits = (chosenCatalogItems: CatalogItem[]) => {
  chosenCatalogItems.forEach(item => {
    const unit = masterOrgUnits.find(u => u.id === item.id);
    if (unit && !unitsList.value.some(r => r.unit_id === unit.id)) {
      unitsList.value.push({
        id: Date.now() + Math.random(),
        unit_id: unit.id,
        code: unit.code,
        name: unit.name,
        type: unit.type
      });
    }
  });
  showToast(`Added ${chosenCatalogItems.length} organization units.`);
};

// ─── Selection Management for Sub-table ───
const isAllUnitsSelected = computed(() => {
  return unitsList.value.length > 0 && unitsList.value.every(u => selectedUnitIds.value.includes(u.id));
});

const toggleSelectAllUnits = () => {
  if (isAllUnitsSelected.value) {
    selectedUnitIds.value = [];
  } else {
    selectedUnitIds.value = unitsList.value.map(u => u.id);
  }
};

const toggleUnitSelection = (id: number) => {
  const idx = selectedUnitIds.value.indexOf(id);
  if (idx > -1) {
    selectedUnitIds.value.splice(idx, 1);
  } else {
    selectedUnitIds.value.push(id);
  }
};

// ─── Dynamic Table Inline Actions (Select on the go) ───
const handleSelectUnit = (row: StructureUnitRow) => {
  if (!row.unit_id) {
    row.code = '';
    row.name = '';
    row.type = '';
    return;
  }
  const found = masterOrgUnits.find(u => u.id === Number(row.unit_id));
  if (found) {
    row.code = found.code;
    row.name = found.name;
    row.type = found.type;
  }
};

const addUnitRow = () => {
  unitsList.value.push({
    id: Date.now(),
    unit_id: null,
    code: '',
    name: '',
    type: ''
  });
};

const removeUnitRow = (id: number) => {
  unitsList.value = unitsList.value.filter(u => u.id !== id);
  selectedUnitIds.value = selectedUnitIds.value.filter(uid => uid !== id);
  showToast('Row removed.');
};

const handleBatchDeleteUnits = () => {
  const toDelete = new Set(selectedUnitIds.value);
  unitsList.value = unitsList.value.filter(u => !toDelete.has(u.id));
  selectedUnitIds.value = [];
  showToast('Selected rows removed.');
};

// ─── Global Save & Clear ───
const fieldErrors = reactive<Record<string, string>>({});

const clearFieldError = (key: string) => {
  if (fieldErrors[key]) delete fieldErrors[key];
};

/** Reads the form only, so the checklist can run it on every edit. */
const collectErrors = (): Record<string, string> => {
  const errors: Record<string, string> = {};
  if (!form.value.name.trim()) errors.name = 'Structure Name is required.';
  if (!form.value.effective_from) errors.effective_from = 'Effective From Date is required.';
  return errors;
};

const {
  items: problemItems,
  isOpen: hasProblems,
  check: checkProblems,
  clear: clearProblems,
  goTo: goToProblem
} = useProblemChecklist(() =>
  fieldProblems(collectErrors(), () => (activeTab.value = 'structures'))
);

const validateForm = (): boolean => {
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  Object.assign(fieldErrors, collectErrors());
  return checkProblems();
};

const handleSave = () => {
  if (!validateForm()) return;

  isSaved.value = true;
  showToast(`Organization Structure "${form.value.name}" saved successfully.`);

  setTimeout(() => {
    router.push('/hr/org-structures');
  }, 1200);
};

const clearForm = () => {
  form.value = {
    name: '',
    entity_id: '',
    structure_state_lookup_value_id: 'active',
    effective_from: new Date().toISOString().split('T')[0],
    effective_to: '',
    description: ''
  };
  unitsList.value = [];
  selectedUnitIds.value = [];
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  clearProblems();
  isSaved.value = false;
  showToast('Form cleared.');
};

// ─── Toast (Strict useToast Standard) ───
const showToast = (msg: string) => {
  toast.success('Organization Structure', msg);
};

const showMoreMenu = ref(false);

const handleSaveAsDraft = () => {
  showMoreMenu.value = false;
  form.value.structure_state_lookup_value_id = 'draft';
  isSaved.value = true;
  toast.success('Draft Saved', 'Organization structure saved as Draft.');
  setTimeout(() => {
    router.push('/hr/org-structures');
  }, 500);
};

const onDocumentClick = (e: MouseEvent) => {
  const target = e.target as HTMLElement;
  if (!target.closest('.header-more-menu-wrapper')) {
    showMoreMenu.value = false;
  }
};

// ─── Mounted: Hydrate from Route Query if expanded ───
onMounted(() => {
  document.addEventListener('click', onDocumentClick);
  if (route.query.name) form.value.name = String(route.query.name);
  if (route.query.entity_id) form.value.entity_id = String(route.query.entity_id);
  if (route.query.effective_from) form.value.effective_from = String(route.query.effective_from);
  if (route.query.effective_to) form.value.effective_to = String(route.query.effective_to);
  if (route.query.description) form.value.description = String(route.query.description);
});

onUnmounted(() => {
  document.removeEventListener('click', onDocumentClick);
});
</script>

<template>
  <div class="org-structure-create-page">
    <!-- Top Action & Breadcrumb Navigation Bar (Exact Critic Match) -->
    <div class="create-header-bar">
      <div class="header-left">
        <AppBreadcrumb :items="breadcrumbItems" noMargin>
          <template #badge>
            <SaveStateBadge :isSaved="isSaved" :isDraft="form.structure_state_lookup_value_id === 'draft'" />
          </template>
        </AppBreadcrumb>
      </div>

      <div class="header-actions">
        <!-- 3-Dots Action Menu (Available for Draft support) -->
        <div class="header-more-menu-wrapper">
          <AppButton 
            variant="secondary-gray" 
            size="md" 
            iconOnly
            @click.stop="showMoreMenu = !showMoreMenu"
            aria-label="More Options"
          >
            <MoreVertical :size="16" />
          </AppButton>
          
          <div v-if="showMoreMenu" class="header-more-dropdown" @click.stop>
            <button type="button" class="more-menu-item" @click="handleSaveAsDraft">
              <Save :size="14" class="menu-item-icon" />
              <span>Save as Draft</span>
            </button>
          </div>
        </div>

        <AppButton 
          variant="outline" 
          size="md" 
          @click="clearForm"
        >
          <template #icon-left><X :size="14" /></template>
          Clear Form
        </AppButton>
        <AppButton 
          variant="primary" 
          size="md" 
          @click="handleSave"
        >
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

    <!-- Capsule Tabs Navigation Standard (<BaseTabs /> Matching Image 1 & 2) -->
    <div class="create-tabs-wrapper">
      <BaseTabs 
        v-model="activeTab"
        :tabs="tabs"
        size="md"
      />
    </div>

    <!-- ══════════════════════════════════════════════════════════════ -->
    <!-- TAB 1: ORGANIZATION STRUCTURES (Information Card)             -->
    <!-- ══════════════════════════════════════════════════════════════ -->
    <div v-show="activeTab === 'structures'" class="tab-content-container">
      <div class="clean-card">
        <div class="section-title-box">
          <h2 class="section-title">Organization Structure Information</h2>
        </div>

        <!-- 3-Column Responsive Grid (No Code Input - Clean Critic Layout) -->
        <div class="form-grid-3">
          <FormEntitySelect
            label="Owning Entity"
            v-model="form.entity_id"
            placeholder="Select Entity"
            :options="[
              { label: 'QMT Bole', value: '1' },
              { label: 'QMT Mekanisa', value: '2' },
              { label: 'QMT koye', value: '3' },
              { label: 'Haleta Addis Ababa HQ', value: '4' }
            ]"
          />

          <FormInput 
            label="Structure Name" 
            v-model="form.name" 
            required 
            :error="fieldErrors.name"
            data-problem="name"
            @update:model-value="clearFieldError('name')"
          />

          <!-- Effective From Date -->
          <FormInput
            v-model="form.effective_from"
            label="Effective From Date"
            type="date"
            required
            :error="fieldErrors.effective_from"
            data-problem="effective_from"
            @update:model-value="clearFieldError('effective_from')"
          />

          <!-- Effective To Date -->
          <FormInput
            v-model="form.effective_to"
            label="Effective To Date"
            type="date"
            hint="Leave empty while the structure is current."
            :error="fieldErrors.effective_to"
            data-problem="effective_to"
            @update:model-value="clearFieldError('effective_to')"
          />
        </div>

        <!-- Strategic Description Rich Text Editor -->
        <div class="biography-section mt-5">
          <FormRichText
            v-model="form.description"
            label="Strategic Description"
            :max-length="5000"
          />
        </div>
      </div>
    </div>

    <!-- ══════════════════════════════════════════════════════════════ -->
    <!-- TAB 2: ORGANIZATION UNITS (Unit Placement Card)               -->
    <!-- ══════════════════════════════════════════════════════════════ -->
    <div v-show="activeTab === 'units'" class="tab-content-container">
      <div class="clean-card">
        <!-- Accordion Title: Unit Placement ⌵ (Image 1 Critic) -->
        <div 
          class="section-accordion-header" 
          @click="isUnitPlacementOpen = !isUnitPlacementOpen"
        >
          <span class="accordion-title-text">Unit Placement</span>
          <ChevronDown 
            :size="15" 
            class="accordion-chevron"
            :class="{ 'rotate-180': !isUnitPlacementOpen }" 
          />
        </div>

        <div v-show="isUnitPlacementOpen" class="accordion-body-content mt-3">
          <DynamicSubTable
            v-model="unitsList"
            :columns="unitTableColumns"
            entity-name="Organization Unit"
            entity-name-plural="Organization Units"
            empty-text="No rows"
            :multi-select-catalog="orgUnitsCatalog"
            @addMultiple="handleAddMultipleUnits"
          >
            <!-- Inline Cell for unit_id using FormSelect (Product Dropdown with Grouping & Checkmarks) -->
            <template #unit_id="{ row }">
              <div class="cell-grid-select-wrap">
                <FormSelect 
                  v-model="row.unit_id" 
                  :options="orgUnitSelectOptions"
                  placeholder="Select Organization Unit"
                  variant="cell"
                  :teleport="true"
                  :searchable="true"
                  @update:model-value="() => handleSelectUnit(row)" 
                />
              </div>
            </template>

            <!-- Custom Inline Cell for type -->
            <template #type="{ row }">
              <BaseBadge v-if="row.type" color="blue" size="sm" class="capitalize">{{ row.type }}</BaseBadge>
              <span v-else class="text-tertiary text-xs">—</span>
            </template>

            <!-- Expand Modal Slot (Figma 5104:71792 specification) -->
            <template #expand-modal="{ row }">
              <div class="modal-grid-2">
                <div class="modal-form-group">
                  <FormSelect 
                    v-model="row.unit_id" 
                    :options="orgUnitSelectOptions"
                    label="Organization Unit"
                    placeholder="Select Organization Unit"
                    :teleport="true"
                    :searchable="true"
                    @update:model-value="() => handleSelectUnit(row)" 
                  />
                </div>

                <div class="modal-form-group">
                  <FormInput 
                    label="Unit Type (Derived)"
                    :model-value="row.type || '—'" 
                    readonly 
                    disabled 
                  />
                </div>
              </div>
            </template>
          </DynamicSubTable>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.org-structure-create-page {
  padding: 0;
  min-height: calc(100vh - 60px);
}

/* Header Bar */
.create-header-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}

.header-left {
  display: flex;
  align-items: center;
}

.breadcrumb-strip {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: var(--qmt-font-size-sm, 13px);
}

.bc-home-icon {
  color: var(--alias-color-text-tertiary, #737373);
  display: flex;
  align-items: center;
  text-decoration: none;
}
.bc-home-icon:hover { color: var(--alias-color-text-brand-primary, #0b529c); }

.bc-sep {
  color: var(--alias-color-text-tertiary, #a1a1a1);
}

.bc-link {
  color: var(--alias-color-text-tertiary, #737373);
  text-decoration: none;
  font-weight: 500;
}
.bc-link:hover {
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.bc-current {
  color: var(--alias-color-text-secondary, #404040);
  font-weight: 600;
}





.header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.header-more-menu-wrapper {
  position: relative;
  display: inline-flex;
}

.btn-more-action {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  color: var(--alias-color-text-secondary, #404040);
  cursor: pointer;
  transition: all 0.15s ease;
}
.btn-more-action:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
  border-color: var(--alias-color-border-primary, #d4d4d4);
}

.header-more-dropdown {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  min-width: 170px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.08);
  padding: 4px 0;
  z-index: 50;
  animation: fadeIn 0.12s ease-in-out;
}

.more-menu-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 14px;
  border: none;
  background: transparent;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  cursor: pointer;
  text-align: left;
  transition: background-color 0.1s ease;
}
.more-menu-item:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.menu-item-icon {
  color: var(--alias-color-text-tertiary, #737373);
}
.more-menu-item:hover .menu-item-icon {
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.btn-clear-action {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 12px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  color: var(--alias-color-text-secondary, #404040);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  cursor: pointer;
}
.btn-clear-action:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
  border-color: var(--alias-color-border-primary, #d4d4d4);
}

.btn-save-action {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 18px;
  background-color: var(--alias-color-background-brand-blue, #0b529c);
  border: none;
  border-radius: 8px;
  color: #ffffff;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  cursor: pointer;
}
.btn-save-action:hover {
  background-color: var(--alias-color-background-brand-blue-hover, #0d457f);
}

/* Tabs */
.create-tabs-wrapper {
  margin-bottom: 16px;
}

/* Card & Content */
.tab-content-container {
  animation: fadeIn 0.15s ease;
}

.clean-card {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
  padding: 20px 22px;
}

.section-title-box {
  margin-bottom: 16px;
}
.section-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  margin: 0;
}

.form-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: var(--alias-spacing-2xl, 20px) var(--alias-spacing-xl, 16px);
}

/* GC Date Input with Calendar Badge */
.gc-date-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.gc-field-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}
.required-star {
  color: var(--alias-color-icon-error, #e7000b);
}

.gc-date-input-wrap {
  position: relative;
  display: flex;
  align-items: center;
  width: 100%;
  height: 38px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  padding: 0 10px;
  transition: all 0.15s ease;
}
.gc-date-input-wrap:focus-within {
  border-color: var(--alias-color-background-brand-blue, #0b529c);
  box-shadow: 0 0 0 3px rgba(11, 82, 156, 0.08);
}

.gc-cal-icon {
  color: var(--alias-color-text-tertiary, #737373);
  margin-right: 8px;
  flex-shrink: 0;
}

.gc-date-input {
  flex: 1;
  border: none;
  height: 100%;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  outline: none;
  background: transparent;
}

.gc-pill-tag {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  color: var(--alias-color-text-tertiary, #737373);
  background-color: var(--alias-color-background-hover, #f5f5f5);
  padding: 2px 6px;
  border-radius: 4px;
  user-select: none;
}

/* Strategic Description Rich Editor */
.biography-section {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.rich-editor-container {
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  overflow: hidden;
  background: var(--alias-color-background-surface-elevated, #ffffff);
}

.editor-toolbar {
  display: flex;
  align-items: center;
  padding: 6px 10px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  gap: 6px;
  flex-wrap: wrap;
}

.toolbar-dropdown {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
  cursor: pointer;
  padding: 3px 6px;
  border-radius: 4px;
}
.toolbar-dropdown:hover { background: var(--alias-color-background-hover, #f5f5f5); }

.toolbar-divider {
  width: 1px;
  height: 16px;
  background-color: var(--alias-color-background-tertiary, #e5e5e5);
}

.toolbar-icon-group {
  display: flex;
  align-items: center;
  gap: 2px;
}

.editor-icon-btn {
  background: none;
  border: none;
  padding: 4px 6px;
  border-radius: 4px;
  color: var(--alias-color-text-tertiary, #737373);
  font-size: var(--qmt-font-size-xs, 11px);
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 2px;
  transition: background 0.15s;
}
.editor-icon-btn:hover { background: var(--alias-color-background-tertiary, #e5e5e5); color: var(--alias-color-text-secondary, #404040); }

.editor-color-box {
  width: 14px;
  height: 14px;
  background: var(--alias-color-text-secondary, #404040);
  border: 1px solid var(--alias-color-border-primary, #d4d4d4);
  border-radius: 2px;
  cursor: pointer;
  margin: 0 4px;
}

.editor-textarea {
  width: 100%;
  padding: 12px 14px;
  border: none;
  outline: none;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  line-height: 1.55;
  resize: vertical;
  font-family: inherit;
}

.editor-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 12px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
}

.char-count-pill {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  padding: 2px 8px;
  border-radius: 9999px;
}

.editor-resize-handle {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-disabled, #a1a1a1);
  cursor: se-resize;
  user-select: none;
}

/* Accordion in Tab 2 */
.section-accordion-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  cursor: pointer;
  padding: 2px 0 8px;
  user-select: none;
}

.accordion-title-text {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.accordion-chevron {
  color: var(--alias-color-text-tertiary, #737373);
  transition: transform 0.2s ease;
}

/* Dynamic Child Sub-Table Standards */
.child-table-wrapper {
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  overflow: hidden;
  background: var(--alias-color-background-surface-elevated, #ffffff);
}

.child-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
}

.child-table-header {
  background-color: var(--alias-color-background-primary, #fafafa);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.child-th {
  padding: 8px 12px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  border-right: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  white-space: nowrap;
  user-select: none;
}
.child-th:last-child {
  border-right: none;
}

.child-th-check {
  width: 44px;
  text-align: center;
}

.child-th-no {
  width: 44px;
  text-align: center;
}

.child-th-col-icon {
  width: 44px;
  text-align: center;
}

.col-icon-hider {
  color: var(--alias-color-text-tertiary, #a1a1a1);
  margin: 0 auto;
}

.child-tr {
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  transition: background-color 0.1s ease;
}
.child-tr:last-child {
  border-bottom: none;
}
.child-tr:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.child-td {
  padding: 4px 8px;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-secondary, #404040);
  border-right: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  vertical-align: middle;
}
.child-td:last-child {
  border-right: none;
}

.child-td-empty {
  padding: 36px 16px;
  text-align: center;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #a1a1a1);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
}

.child-td-check {
  width: 44px;
  text-align: center;
}

.child-td-no {
  width: 44px;
  text-align: center;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.child-td-col-icon {
  width: 44px;
  text-align: center;
}

.child-inline-select {
  width: 100%;
  height: 30px;
  border: 1px solid transparent;
  border-radius: 4px;
  padding: 0 6px;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-secondary, #404040);
  background: transparent;
  outline: none;
  cursor: pointer;
  transition: all 0.15s ease;
}
.child-inline-select:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
  border-color: var(--alias-color-border-subtle, #e5e5e5);
}
.child-inline-select:focus {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border-color: var(--alias-color-background-brand-blue, #0b529c);
  box-shadow: 0 0 0 2px rgba(11, 82, 156, 0.08);
}

.table-checkbox {
  appearance: none;
  -webkit-appearance: none;
  width: 17px;
  height: 17px;
  min-width: 17px;
  min-height: 17px;
  border-radius: 5px;
  border: 1.5px solid var(--alias-color-border-primary, #d4d4d4);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  cursor: pointer;
  display: inline-grid;
  place-content: center;
  position: relative;
  vertical-align: middle;
  outline: none;
  margin: 0;
  padding: 0;
  transition: all 0.15s ease;
  flex-shrink: 0;
}

.table-checkbox:hover:not(:checked):not(:disabled) {
  border-color: var(--alias-color-border-primary, #d4d4d4);
  background-color: var(--alias-color-background-primary, #fafafa);
}

.table-checkbox:checked {
  background-color: var(--alias-color-background-brand-blue, #0b529c);
  border-color: var(--alias-color-background-brand-blue, #0b529c);
  background-image: url("data:image/svg+xml,%3csvg viewBox='0 0 16 16' fill='none' stroke='white' stroke-width='2.6' stroke-linecap='round' stroke-linejoin='round' xmlns='http://www.w3.org/2000/svg'%3e%3cpolyline points='3.5 8.5 6.5 11.5 12.5 5.5'/%3e%3c/svg%3e");
  background-position: center;
  background-repeat: no-repeat;
  background-size: 75% 75%;
}

.btn-add-row {
  height: 32px;
  padding: 0 14px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 6px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  cursor: pointer;
  margin-top: 12px;
  transition: all 0.15s ease;
}
.btn-add-row:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
  border-color: var(--alias-color-border-primary, #d4d4d4);
}

.row-selected td {
  background-color: var(--alias-color-background-primary, #fafafa) !important;
}

.type-pill {
  display: inline-block;
  padding: 1.5px 7px;
  border-radius: 12px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  background-color: var(--alias-color-background-brand-blue-surface, #f1f7fe);
  color: var(--alias-color-text-info, #0069a8);
  border: 1px solid var(--alias-color-border-info, #74d4ff);
}

.btn-icon-danger {
  background: transparent;
  border: none;
  color: var(--alias-color-text-tertiary, #a1a1a1);
  cursor: pointer;
  padding: 4px;
  border-radius: 4px;
  transition: all 0.15s ease;
}
.btn-icon-danger:hover {
  color: var(--alias-color-icon-error, #e7000b);
  background-color: var(--alias-color-background-error-surface, #fef2f2);
}

@keyframes fadeIn {
  from { opacity: 0; transform: translateY(2px); }
  to { opacity: 1; transform: translateY(0); }
}
</style>
