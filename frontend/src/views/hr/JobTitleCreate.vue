<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import {
  X, Briefcase, Search, UserCheck,
  DollarSign, Calculator, Truck, Building2,
  Scale, Laptop, ShieldCheck, Award,
  BadgeCheck, Users, Landmark, Clock,
  HeartPulse, FileText, ShoppingBag, Target,
  BookOpen, Wrench, GraduationCap
} from 'lucide-vue-next';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';
import AppBreadcrumb from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseModal from '../../components/common/overlays/BaseModal.vue';
import { fieldProblems, useProblemChecklist } from '../../composables/useProblemChecklist';
import { useToast } from '../../composables/useToast';

const router = useRouter();
const route = useRoute();

// â”€â”€â”€ Breadcrumb Navigation â”€â”€â”€
const breadcrumbItems = [
  { label: 'Job Titles & Roles', to: '/hr/job-titles' },
  { label: 'Create Job Title' }
];

// â”€â”€â”€ Document State â”€â”€â”€
const { toast } = useToast();
const isSaved = ref(false);
const showIconPickerModal = ref(false);
const iconSearchQuery = ref('');
const selectedIconCategory = ref('All');

// â”€â”€â”€ Options & Catalogues â”€â”€â”€
const categoryOptions = [
  { label: 'Non-Management (OT & Benefits Eligible)', value: 'non_management' },
  { label: 'Management (Leadership / Salaried)', value: 'management' },
  { label: 'Executive (C-Suite / Executive Board)', value: 'executive' }
];

const entityOptions = [
  { value: 1, label: 'QMT Business Group (HQ)' },
  { value: 3, label: 'Haleta Addis Ababa HQ' },
  { value: 7, label: 'Haleta Grand Hotel & Suites' },
  { value: 9, label: 'Haleta Hawassa Hub' }
];

const statusOptions = [
  { label: 'Approved for All (acceptForAll)', value: 'acceptForAll' },
  { label: 'Approved for This (acceptForThis)', value: 'acceptForThis' },
  { label: 'Pending Approval (pending)', value: 'pending' }
];

// â”€â”€â”€ Form State (Schema lines 1110â€“1122) â”€â”€â”€
const form = ref({
  name: '',
  category: 'non_management',
  entity_id: '' as number | '',
  status: 'acceptForAll',
  icon_id: null as number | null,
  icon_name: null as string | null,
  description: ''
});

// â”€â”€â”€ Icon Catalogue (HR_Schema_final-v4 lines 1119 & 1124) â”€â”€â”€
interface RoleIconItem {
  id: number;
  name: string;
  label: string;
  category: string;
  component: any;
}

const iconCatalogue: RoleIconItem[] = [
  { id: 20, name: 'Briefcase', label: 'General Role', category: 'Executive', component: Briefcase },
  { id: 21, name: 'UserCheck', label: 'HR Officer', category: 'Human Resources', component: UserCheck },
  { id: 22, name: 'DollarSign', label: 'Cashier', category: 'Finance', component: DollarSign },
  { id: 23, name: 'Calculator', label: 'Financial Accountant', category: 'Finance', component: Calculator },
  { id: 24, name: 'Truck', label: 'Procurement Officer', category: 'Operations', component: Truck },
  { id: 25, name: 'Building2', label: 'Finance Manager', category: 'Executive', component: Building2 },
  { id: 26, name: 'Users', label: 'People & Culture', category: 'Human Resources', component: Users },
  { id: 27, name: 'ShieldCheck', label: 'Compliance Officer', category: 'Governance', component: ShieldCheck },
  { id: 28, name: 'Award', label: 'Director / Executive', category: 'Executive', component: Award },
  { id: 29, name: 'BadgeCheck', label: 'Certified Specialist', category: 'Governance', component: BadgeCheck },
  { id: 30, name: 'Scale', label: 'Legal Counsel', category: 'Governance', component: Scale },
  { id: 31, name: 'Laptop', label: 'Systems & IT Analyst', category: 'Technical', component: Laptop },
  { id: 32, name: 'Landmark', label: 'Treasury & Banking', category: 'Finance', component: Landmark },
  { id: 33, name: 'Clock', label: 'Shift Roster Lead', category: 'Operations', component: Clock },
  { id: 34, name: 'HeartPulse', label: 'Occupational Health', category: 'Human Resources', component: HeartPulse },
  { id: 35, name: 'FileText', label: 'Executive Administrator', category: 'Administration', component: FileText },
  { id: 36, name: 'ShoppingBag', label: 'Commercial Sales', category: 'Operations', component: ShoppingBag },
  { id: 37, name: 'Target', label: 'Strategic Planning', category: 'Executive', component: Target },
  { id: 38, name: 'BookOpen', label: 'Learning & Dev Lead', category: 'Human Resources', component: BookOpen },
  { id: 39, name: 'Wrench', label: 'Facilities Engineer', category: 'Technical', component: Wrench },
  { id: 40, name: 'GraduationCap', label: 'Training Officer', category: 'Human Resources', component: GraduationCap }
];

const iconCategories = ['All', 'Executive', 'Human Resources', 'Finance', 'Operations', 'Governance', 'Technical', 'Administration'];

const filteredIcons = computed(() => {
  return iconCatalogue.filter(item => {
    if (selectedIconCategory.value !== 'All' && item.category !== selectedIconCategory.value) {
      return false;
    }
    if (iconSearchQuery.value.trim()) {
      const q = iconSearchQuery.value.toLowerCase();
      return item.name.toLowerCase().includes(q) || item.label.toLowerCase().includes(q) || item.category.toLowerCase().includes(q);
    }
    return true;
  });
});

const selectedIconComponent = computed(() => {
  if (!form.value.icon_name) return null;
  const match = iconCatalogue.find(i => i.name === form.value.icon_name);
  return match ? match.component : null;
});

const selectIcon = (item: RoleIconItem) => {
  form.value.icon_id = item.id;
  form.value.icon_name = item.name;
  showIconPickerModal.value = false;
  showToast(`Selected icon: ${item.label}`);
};

const clearSelectedIcon = () => {
  form.value.icon_id = null;
  form.value.icon_name = null;
  showToast('Icon cleared.');
};

// â”€â”€â”€ Toast Banner â”€â”€â”€
const showToast = (msg: string) => {
  toast.success(msg);
};

// â”€â”€â”€ Actions â”€â”€â”€
// Problems to fix before saving
const fieldErrors = ref<Record<string, string>>({});

const collectErrors = (): Record<string, string> => {
  const errors: Record<string, string> = {};
  if (!form.value.entity_id) errors.entity_id = 'Owning Entity is required.';
  if (!form.value.name.trim()) errors.name = 'Job Title Name is required.';
  if (!form.value.category) errors.category = 'Position Category is required.';
  if (!form.value.status) errors.status = 'Governance Approval Scope is required.';
  return errors;
};

const {
  items: problemItems,
  isOpen: hasProblems,
  check: checkProblems,
  clear: clearProblems,
  goTo: goToProblem
} = useProblemChecklist(() => fieldProblems(collectErrors()));

const validateForm = (): boolean => {
  fieldErrors.value = collectErrors();
  return checkProblems();
};

// An inline error goes away as soon as its input is fixed
watch(
  form,
  () => {
    const current = collectErrors();
    Object.keys(fieldErrors.value).forEach((key) => {
      if (current[key]) fieldErrors.value[key] = current[key];
      else delete fieldErrors.value[key];
    });
  },
  { deep: true }
);

const handleSave = () => {
  if (!validateForm()) return;

  isSaved.value = true;
  showToast(`Job Title "${form.value.name.trim()}" created successfully.`);

  setTimeout(() => {
    router.push('/hr/job-titles');
  }, 1200);
};

const clearForm = () => {
  form.value = {
    name: '',
    category: 'non_management',
    entity_id: '',
    status: 'acceptForAll',
    icon_id: null,
    icon_name: null,
    description: ''
  };
  isSaved.value = false;
  fieldErrors.value = {};
  clearProblems();
  showToast('Form cleared.');
};

// â”€â”€â”€ Mounted: Hydrate from Route Query if navigated from Quick Create â”€â”€â”€
onMounted(() => {
  if (route.query.name) form.value.name = String(route.query.name);
  if (route.query.category) form.value.category = String(route.query.category);
  if (route.query.entity_id) form.value.entity_id = Number(route.query.entity_id);
});
</script>

<template>
  <div class="job-title-create-page">
    <!-- Top Action & Breadcrumb Navigation Bar (Exact Critic Standard) -->
    <div class="create-header-bar">
      <div class="header-left">
        <AppBreadcrumb :items="breadcrumbItems" noMargin>
          <template #badge>
            <SaveStateBadge :isSaved="isSaved" />
          </template>
        </AppBreadcrumb>
      </div>

      <div class="header-actions">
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

    <!-- â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• -->
    <!-- MASTER CARD: JOB TITLE FULL SPECIFICATIONS (Schema 1110â€“1131) -->
    <!-- â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• -->
    <ProblemChecklist
      v-if="hasProblems"
      :items="problemItems"
      action-label="Save"
      @select="goToProblem"
      @action="handleSave"
      @close="clearProblems"
    />

    <div class="create-content-container">
      <div class="clean-card">
        <div class="section-title-box">
          <h2 class="section-title">Job Title &amp; Role Specifications</h2>
          <p class="section-subtitle">
            Establish standardized enterprise role nomenclature, functional categorization, governance approval scope, visual iconography, and operational scope.
          </p>
        </div>

        <!-- â”€â”€â”€ THE ICON SECTION CARD (Exact Pixel-Aligned Match to User UI) â”€â”€â”€ -->
        <div class="icon-selector-card">
          <div class="icon-card-left">
            <!-- Blank Squircle / Selected Icon Box -->
            <div class="icon-preview-box">
              <component 
                :is="selectedIconComponent" 
                v-if="selectedIconComponent" 
                :size="22" 
                class="selected-role-icon" 
              />
            </div>

            <!-- Title and Subtitle Text Block -->
            <div class="icon-card-meta">
              <span class="icon-card-title">Select an icon</span>
              <span class="icon-card-subtitle">Pick from your icon library</span>
            </div>
          </div>

          <!-- Right Action: Browse Button -->
          <div class="icon-card-actions">
            <button 
              v-if="form.icon_name" 
              type="button" 
              class="btn-remove-icon" 
              @click="clearSelectedIcon"
            >
              Remove
            </button>
            <button 
              type="button" 
              class="btn-browse-icon" 
              @click="showIconPickerModal = true"
            >
              Browse
            </button>
          </div>
        </div>

        <!-- â”€â”€â”€ CORE ATTRIBUTES GRID (Rule 16: Zero Manual Code Input) â”€â”€â”€ -->
        <div class="form-grid-2">
          <!-- Owning Entity: Schema entity_id FK -->
          <FormEntitySelect
            label="Owning Entity"
            v-model="form.entity_id"
            :error="fieldErrors.entity_id"
            data-problem="entity_id"
            :options="entityOptions"
            placeholder="Select Entity"
            required
          />

          <!-- Job Title Name: Schema localized name -->
          <FormInput
            label="Job Title Name"
            v-model="form.name"
            :error="fieldErrors.name"
            data-problem="name"
            required
          />

          <!-- Position Category: Schema category_lookup_value_id -->
          <FormSelect
            label="Position Category"
            v-model="form.category"
            :error="fieldErrors.category"
            data-problem="category"
            :options="categoryOptions"
            placeholder="Select Category"
            required
          />

          <!-- Governance Approval Scope: Schema status_lookup_value_id -->
          <FormSelect
            label="Governance Approval Scope"
            v-model="form.status"
            :error="fieldErrors.status"
            data-problem="status"
            :options="statusOptions"
            placeholder="Select Scope"
            required
          />
        </div>

        <!-- â”€â”€â”€ STRATEGIC JOB SUMMARY & SCOPE â”€â”€â”€ -->
        <div class="biography-section mt-5">
          <FormRichText
            v-model="form.description"
            label="Role Purpose & Operational Scope"
            :max-length="5000"
          />
        </div>
      </div>
    </div>

    <!-- â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• -->
    <!-- ICON PICKER MODAL (Browse From Icon Library)                  -->
    <!-- â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• -->
    <BaseModal
      :show="showIconPickerModal"
      title="Role Icon Library"
      subtitle="Select a standard icon to visually represent this job title in directories and rosters."
      size="lg"
      @close="showIconPickerModal = false"
    >
        <!-- Search & Category Filters -->
        <div class="icon-modal-controls">
          <div class="icon-search-bar">
            <FormInput
              v-model="iconSearchQuery"
              type="text"
              :icon="Search"
              placeholder="Search icons (e.g. HR, cashier, manager, truck)..."
            />
          </div>

          <div class="icon-category-chips">
            <button 
              v-for="cat in iconCategories" 
              :key="cat"
              type="button" 
              class="icon-chip"
              :class="{ 'chip-active': selectedIconCategory === cat }"
              @click="selectedIconCategory = cat"
            >
              {{ cat }}
            </button>
          </div>
        </div>

        <!-- Icons Grid -->
        <div class="icon-grid-scroll">
          <div class="icon-grid">
            <button
              v-for="item in filteredIcons"
              :key="item.id"
              type="button"
              class="icon-grid-item"
              :class="{ 'icon-item-selected': form.icon_id === item.id }"
              @click="selectIcon(item)"
            >
              <div class="icon-box-inner">
                <component :is="item.component" :size="20" class="catalog-icon" />
              </div>
              <span class="icon-item-label">{{ item.label }}</span>
            </button>
          </div>

          <div v-if="filteredIcons.length === 0" class="icon-empty-state">
            <p>No icons found matching "{{ iconSearchQuery }}".</p>
          </div>
        </div>

      <template #footer>
        <AppButton variant="outline" size="md" @click="showIconPickerModal = false">
          Cancel
        </AppButton>
      </template>
    </BaseModal>
  </div>
</template>

<style scoped>
.job-title-create-page {
  padding: 0;
  min-height: 100vh;
  box-sizing: border-box;
}

/* Header Bar */
.create-header-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20px;
}

.breadcrumb-strip {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: var(--qmt-font-size-sm, 13px);
}

.bc-home-icon {
  color: var(--alias-color-text-tertiary, #737373);
  display: flex;
  align-items: center;
}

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
  gap: 10px;
}

.btn-clear-action {
  display: flex;
  align-items: center;
  gap: 6px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  padding: 8px 14px;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-clear-action:hover {
  background: var(--alias-color-background-primary, #fafafa);
  color: var(--alias-color-text-error, #c10007);
  border-color: var(--alias-color-border-error, #ffa2a2);
}

.btn-save-action {
  background: var(--alias-color-background-brand-blue, #0b529c);
  color: #ffffff;
  border: none;
  border-radius: 8px;
  padding: 8px 20px;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.btn-save-action:hover {
  background: var(--alias-color-background-brand-blue-hover, #0d457f);
}

/* Master Card */
.create-content-container {
  max-width: 1000px;
  margin: 0 auto;
}

.clean-card {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
  padding: 24px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.03);
}

.section-title-box {
  margin-bottom: 20px;
}

.section-title {
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  margin: 0 0 4px 0;
}

.section-subtitle {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
  margin: 0;
}

/* â”€â”€â”€ THE ICON SELECTOR CARD (Exact Match to User Image 2) â”€â”€â”€ */
.icon-selector-card {
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  padding: 14px 20px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 24px;
}

.icon-card-left {
  display: flex;
  align-items: center;
  gap: 16px;
}

.icon-preview-box {
  width: 46px;
  height: 46px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  background: var(--alias-color-background-primary, #fafafa);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.selected-role-icon {
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.icon-card-meta {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.icon-card-title {
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  line-height: 1.2;
}

.icon-card-subtitle {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.icon-card-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}

.btn-browse-icon {
  background: transparent;
  border: none;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
  cursor: pointer;
  padding: 6px 14px;
  border-radius: 6px;
  transition: all 0.15s ease;
}

.btn-browse-icon:hover {
  color: var(--alias-color-text-brand-primary, #0b529c);
  background: var(--alias-color-background-hover, #f5f5f5);
}

.btn-remove-icon {
  background: transparent;
  border: none;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-icon-error, #e7000b);
  cursor: pointer;
  padding: 6px 10px;
  border-radius: 6px;
}

.btn-remove-icon:hover {
  background: var(--alias-color-background-error-surface, #fef2f2);
}

/* Form Grid */
.form-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--alias-spacing-2xl, 20px) var(--alias-spacing-xl, 16px);
}

/* Strategic Rich Text Editor (Rule 18) */
.biography-section {
  margin-top: 24px;
}

.gc-field-label {
  display: block;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  margin-bottom: 6px;
}

.rich-editor-container {
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  overflow: hidden;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.rich-editor-container:focus-within {
  border-color: var(--alias-color-background-brand-blue, #0b529c);
  box-shadow: 0 0 0 3px rgba(11, 82, 156, 0.08);
}

.editor-toolbar {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 12px;
  background: var(--alias-color-background-primary, #fafafa);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  flex-wrap: wrap;
}

.toolbar-dropdown {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-secondary, #404040);
  padding: 4px 8px;
  border-radius: 4px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  cursor: pointer;
}

.toolbar-divider {
  width: 1px;
  height: 18px;
  background: var(--alias-color-background-tertiary, #e5e5e5);
  margin: 0 4px;
}

.toolbar-icon-group {
  display: flex;
  align-items: center;
  gap: 2px;
}

.editor-icon-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border: none;
  background: transparent;
  border-radius: 4px;
  color: var(--alias-color-text-secondary, #404040);
  font-size: var(--qmt-font-size-xs, 11px);
  cursor: pointer;
  transition: background 0.12s;
}

.editor-icon-btn:hover {
  background: var(--alias-color-background-tertiary, #e5e5e5);
}

.editor-color-box {
  width: 18px;
  height: 18px;
  border-radius: 3px;
  background: var(--alias-color-background-brand-blue, #0b529c);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  cursor: pointer;
  margin: 0 4px;
}

.editor-textarea {
  width: 100%;
  padding: 12px 14px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  border: none;
  outline: none;
  resize: vertical;
  min-height: 120px;
  box-sizing: border-box;
  font-family: inherit;
  line-height: 1.5;
}

.editor-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 12px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background: var(--alias-color-background-primary, #fafafa);
}

.char-count-pill {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.editor-resize-handle {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #a1a1a1);
  user-select: none;
}

/* Icon Picker Modal */
.icon-modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(10, 13, 18, 0.4);
  backdrop-filter: blur(2px);
  display: flex;
  align-items: flex-start;
  justify-content: center;
  z-index: 999;
  padding: var(--qmt-modal-top-offset, clamp(48px, 7vh, 72px)) 24px var(--qmt-modal-bottom-offset, 40px);
}

.icon-modal-content {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border-radius: 12px;
  width: 580px;
  max-width: 90vw;
  max-height: var(--qmt-modal-max-height, calc(100vh - 112px));
  display: flex;
  flex-direction: column;
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04);
  overflow: hidden;
}

.icon-modal-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding: 18px 20px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.icon-modal-title {
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  margin: 0 0 4px 0;
}

.icon-modal-subtitle {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  margin: 0;
}

.btn-modal-close {
  background: transparent;
  border: none;
  color: var(--alias-color-text-tertiary, #a1a1a1);
  cursor: pointer;
  padding: 4px;
  border-radius: 6px;
}

.btn-modal-close:hover {
  color: var(--alias-color-text-secondary, #404040);
  background: var(--alias-color-background-hover, #f5f5f5);
}

.icon-modal-controls {
  padding: 14px 20px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background: var(--alias-color-background-primary, #fafafa);
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.icon-search-bar {
  position: relative;
  display: flex;
  align-items: center;
}

.icon-search-icon {
  position: absolute;
  left: 10px;
  color: var(--alias-color-text-tertiary, #a1a1a1);
}

.icon-search-input {
  width: 100%;
  height: 36px;
  padding: 0 12px 0 32px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  outline: none;
  background: var(--alias-color-background-primary, #fafafa);
}

.icon-search-input:focus {
  border-color: var(--alias-color-background-brand-blue, #0b529c);
}

.icon-category-chips {
  display: flex;
  gap: 6px;
  overflow-x: auto;
  padding-bottom: 2px;
}

.icon-chip {
  padding: 4px 10px;
  border-radius: 9999px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background: var(--alias-color-background-surface-elevated, #ffffff);
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.12s ease;
}

.icon-chip:hover {
  border-color: var(--alias-color-border-primary, #d4d4d4);
  color: var(--alias-color-text-secondary, #404040);
}

.icon-chip.chip-active {
  background: var(--alias-color-background-brand-blue, #0b529c);
  color: #ffffff;
  border-color: var(--alias-color-background-brand-blue, #0b529c);
}

.icon-grid-scroll {
  padding: 16px 20px;
  overflow-y: auto;
  max-height: 360px;
}

.icon-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
}

.icon-grid-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 12px 8px;
  border-radius: 8px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background: var(--alias-color-background-surface-elevated, #ffffff);
  cursor: pointer;
  transition: all 0.15s ease;
}

.icon-grid-item:hover {
  border-color: var(--alias-color-background-brand-blue, #0b529c);
  background: var(--alias-color-background-brand-blue-surface, #f1f7fe);
}

.icon-grid-item.icon-item-selected {
  border-color: var(--alias-color-background-brand-blue, #0b529c);
  background: var(--alias-color-background-brand-blue-surface, #f1f7fe);
  box-shadow: 0 0 0 2px rgba(11, 82, 156, 0.15);
}

.icon-box-inner {
  width: 36px;
  height: 36px;
  border-radius: 8px;
  background: var(--alias-color-background-primary, #fafafa);
  display: flex;
  align-items: center;
  justify-content: center;
}

.catalog-icon {
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.icon-item-label {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-secondary, #404040);
  text-align: center;
  font-weight: 500;
  line-height: 1.2;
}

.icon-empty-state {
  padding: 32px 16px;
  text-align: center;
  color: var(--alias-color-text-tertiary, #a1a1a1);
  font-size: var(--qmt-font-size-sm, 13px);
}

.icon-modal-footer {
  display: flex;
  justify-content: flex-end;
  padding: 12px 20px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background: var(--alias-color-background-primary, #fafafa);
}

.btn-modal-cancel {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  padding: 6px 14px;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  cursor: pointer;
}

.btn-modal-cancel:hover {
  background: var(--alias-color-background-primary, #fafafa);
}
</style>
