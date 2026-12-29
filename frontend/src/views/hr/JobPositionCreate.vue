<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import {
  X, Briefcase, GraduationCap, Plus,
  Trash2, ChevronDown, Table, Maximize2,
  ArrowUp, ArrowDown, Copy
} from 'lucide-vue-next';
import IconColumnSolid from '../../components/common/ui/IconColumnSolid.vue';
import BaseTabs, { type TabItem } from '../../components/common/navigation/BaseTabs.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormToggle from '../../components/common/forms/FormToggle.vue';
import TableFloatingBar from '../../components/common/tables/TableFloatingBar.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';
import AppBreadcrumb from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseModal from '../../components/common/overlays/BaseModal.vue';
import {
  fieldProblems,
  focusProblemTarget,
  rowTargets,
  useProblemChecklist,
  type ChecklistProblem
} from '../../composables/useProblemChecklist';
import { useToast } from '../../composables/useToast';

const router = useRouter();
const route = useRoute();

// ─── Breadcrumb Navigation ───
const breadcrumbItems = [
  { label: 'Job Positions', to: '/hr/job-positions' },
  { label: 'Create Job Position' }
];

// ─── Document State ───
const { toast } = useToast();
const isSaved = ref(false);
const isRequirementsOpen = ref(false);

// ─── Active Tab (BaseTabs Capsule Standard) ───
type TabId = 'position' | 'requirements';
const activeTab = ref<TabId>('position');

const tabs = computed<TabItem[]>(() => [
  { id: 'position', label: 'Position Detail', icon: Briefcase },
  { id: 'requirements', label: 'Requirements & Qualifications', icon: GraduationCap }
]);

// ─── Catalogue Options (FK Selects conforming to Schema lines 1152-1176) ───
// ─── Catalogue Options (FK Selects conforming to Schema lines 1152-1201) ───
const jobTitleOptions = [
  { value: 12, label: 'HR Officer (JT-HR-OFF)' },
  { value: 24, label: 'Senior Cashier (JT-SR-CSH)' },
  { value: 30, label: 'Finance Manager (JT-FIN-MGR)' },
  { value: 31, label: 'Financial Accountant (JT-FIN-ACC)' },
  { value: 40, label: 'Procurement Officer (JT-PRC-OFF)' }
];

const jobLevelOptions = [
  { value: 1, label: 'Junior (LVL-JR)' },
  { value: 2, label: 'Officer (LVL-OFF)' },
  { value: 3, label: 'Senior (LVL-SR)' },
  { value: 4, label: 'Lead (LVL-LEAD)' },
  { value: 5, label: 'Manager (LVL-MGR)' },
  { value: 6, label: 'Director (LVL-DIR)' }
];

const orgUnitOptions = [
  { value: 1, label: 'Human Resources (OU-HR)' },
  { value: 2, label: 'Finance & Corporate Services Division (OU-FIN)' },
  { value: 6, label: 'Payroll & Benefits Section (OU-PAY)' },
  { value: 8, label: 'Commercial Sales & Front Office (OU-SALES)' },
  { value: 4, label: 'Procurement & Logistics Department (OU-PRC)' }
];

const jobGradeOptions = [
  { value: 3, label: 'Grade C1 (Base: 5,000 ETB)' },
  { value: 4, label: 'Grade C2 (Base: 8,000 ETB)' },
  { value: 5, label: 'Grade B2 (Base: 11,000 ETB)' },
  { value: 6, label: 'Grade B1 (Base: 17,000 ETB)' },
  { value: 7, label: 'Grade A3 (Base: 26,000 ETB)' }
];

const reportsToOptions = [
  { value: 30, label: 'Finance Manager (POS-FIN-001)' },
  { value: 11, label: 'HR Director (POS-HR-001)' },
  { value: 38, label: 'Operations Lead (POS-OPS-001)' },
  { value: 20, label: 'Commercial Sales Lead (POS-SALES-001)' }
];

const entityOptions = [
  { value: 1, label: 'QMT Business Group (HQ)' },
  { value: 3, label: 'Haleta Addis Ababa HQ' },
  { value: 7, label: 'Haleta Grand Hotel & Suites' },
  { value: 9, label: 'Haleta Hawassa Hub' }
];

const fieldOfStudyOptions = [
  { value: 1, label: 'Business Administration (BUSINESS)' },
  { value: 3, label: 'Accounting & Finance (ACCOUNTING)' },
  { value: 7, label: 'Finance & Banking (FINANCE)' },
  { value: 9, label: 'Human Resource Management (HRM)' },
  { value: 15, label: 'Supply Chain Management (SUPPLY_CHAIN)' },
  { value: 20, label: 'Computer Science & Software Engineering (CS_SE)' }
];

// All 9 enum values from schema line 1181: POSITION_REQUIREMENT_TYPE
const requirementTypeOptions = [
  { value: 'qualification', label: 'Academic Qualification (qualification)' },
  { value: 'certification', label: 'Professional Certification (certification)' },
  { value: 'skill', label: 'Technical Skill (skill)' },
  { value: 'experience_years', label: 'Years of Experience (experience_years)' },
  { value: 'language', label: 'Spoken Language (language)' },
  { value: 'age_min', label: 'Minimum Age (age_min)' },
  { value: 'age_max', label: 'Maximum Age (age_max)' },
  { value: 'physical_ability', label: 'Physical Ability (physical_ability)' },
  { value: 'driving_license', label: 'Driving License (driving_license)' }
];

// SKILL_CATALOG (Schema line 277)
const skillCatalogOptions = [
  { value: 101, label: 'IFRS Reporting & Standards (ifrs_reporting)' },
  { value: 102, label: 'Peachtree / QuickBooks Accounting (peachtree)' },
  { value: 103, label: 'Point of Sale Operation (pos_operation)' },
  { value: 104, label: 'Cash Management & Treasury (cash_management)' },
  { value: 105, label: 'Supplier Negotiation & Procurement (supplier_negotiation)' },
  { value: 106, label: 'Ethiopian Labour Law Compliance (labour_law_compliance)' },
  { value: 107, label: 'Customer Service & Hospitality (customer_service)' },
  { value: 108, label: 'Data Entry & Spreadsheet Analysis (data_entry)' },
  { value: 109, label: 'Warehouse Management & Inventory (warehouse_management)' },
  { value: 110, label: 'Forklift Operation & Heavy Equipment (forklift_operation)' },
  { value: 111, label: 'Food Safety & Hygiene Standards (food_safety)' },
  { value: 112, label: 'Housekeeping Standards (housekeeping)' },
  { value: 113, label: 'Barista & Beverage Preparation (barista)' },
  { value: 114, label: 'Front Desk Operations (front_desk)' },
  { value: 199, label: 'Other Specialised Skill (other)' }
];

// CERTIFICATION_CATALOG (Schema line 275)
const certCatalogOptions = [
  { value: 201, label: 'ACCA Certified Chartered Accountant (acca)' },
  { value: 202, label: 'CPA Certified Public Accountant (cpa)' },
  { value: 203, label: 'CFA Chartered Financial Analyst (cfa)' },
  { value: 204, label: 'CIA Certified Internal Auditor (cia)' },
  { value: 205, label: 'CISA Certified Information Systems Auditor (cisa)' },
  { value: 206, label: 'Certified HR Professional (hr_professional)' },
  { value: 207, label: 'Public Procurement Specialist (procurement_specialist)' },
  { value: 208, label: 'Occupational Safety & Health (occupational_safety)' },
  { value: 209, label: 'First Aid & Emergency Response (first_aid)' },
  { value: 210, label: 'Food Handler Health Clearance (food_handler)' },
  { value: 211, label: 'Fire Safety & Firefighting (fire_safety)' },
  { value: 212, label: 'Driving License Category B (driving_license_b)' },
  { value: 213, label: 'Driving License Category C (driving_license_c)' },
  { value: 214, label: 'Driving License Category D (driving_license_d)' },
  { value: 215, label: 'Driving License Category F (driving_license_f)' },
  { value: 216, label: 'Engineering Professional License (engineering_license)' },
  { value: 299, label: 'Other Certification (other)' }
];

// LANGUAGE_CATALOG (Schema line 279)
const languageCatalogOptions = [
  { value: 301, label: 'Amharic (amharic)' },
  { value: 302, label: 'English (english)' },
  { value: 303, label: 'Afaan Oromo (afaan_oromo)' },
  { value: 304, label: 'Tigrinya (tigrinya)' },
  { value: 305, label: 'Somali (somali)' },
  { value: 306, label: 'Arabic (arabic)' },
  { value: 307, label: 'Sidama (sidama)' },
  { value: 308, label: 'Wolaytta (wolaytta)' },
  { value: 309, label: 'Hadiyya (hadiyya)' },
  { value: 310, label: 'Afar (afar)' },
  { value: 311, label: 'French (french)' },
  { value: 399, label: 'Other Language (other)' }
];

// ─── Master Form State (Schema lines 1152–1176 - Zero Manual Code Input) ───
const form = ref({
  job_title_id: '' as number | '',
  job_level_id: '' as number | '',
  entity_id: '' as number | '',
  organization_unit_id: '' as number | '',
  job_grade_id: '' as number | '',
  reports_to_position_id: null as number | null,
  authorized_headcount: '' as number | '',
  is_key_position: false,
  guarantee_required_amount: '',
  description: ''
});

// ─── Dynamic Requirements Row Model (JobPositionRequirement lines 1177–1201) ───
export interface PositionRequirementRow {
  id: number;
  requirement_type: string; // POSITION_REQUIREMENT_TYPE: qualification | certification | skill | experience_years | language | age_min | age_max | physical_ability | driving_license
  required_lookup_value_id?: number | string | null; // FK LookupValue (SKILL_CATALOG / CERTIFICATION_CATALOG / LANGUAGE_CATALOG)
  field_of_study_id?: number | string | null; // FK FieldOfStudy for qualifications
  description: string;
  min_value: number | string;
  max_value?: number | string;
  is_mandatory: boolean;
  weight: number | string;
}

// Seeded standard initial requirements matching Schema lines 1194–1200
const requirementsList = ref<PositionRequirementRow[]>([]);
const selectedReqIds = ref<number[]>([]);

// ─── Expand Row Modal State ───
const showReqModal = ref(false);
const activeReqRow = ref<PositionRequirementRow | null>(null);

// ─── Sub-table Selection Management ───
const isAllReqsSelected = computed(() => {
  return requirementsList.value.length > 0 && requirementsList.value.every(r => selectedReqIds.value.includes(r.id));
});

const toggleSelectAllReqs = () => {
  if (isAllReqsSelected.value) {
    selectedReqIds.value = [];
  } else {
    selectedReqIds.value = requirementsList.value.map(r => r.id);
  }
};

const toggleReqSelection = (id: number) => {
  const idx = selectedReqIds.value.indexOf(id);
  if (idx > -1) {
    selectedReqIds.value.splice(idx, 1);
  } else {
    selectedReqIds.value.push(id);
  }
};

// ─── Handler when requirement_type changes ───
const onReqTypeChange = (row: PositionRequirementRow) => {
  row.required_lookup_value_id = null;
  row.field_of_study_id = null;
  row.description = '';
  row.min_value = '';
  row.max_value = '';
};

const syncCatalogueDescription = (row: PositionRequirementRow) => {
  if (row.requirement_type === 'skill' && row.required_lookup_value_id) {
    const s = skillCatalogOptions.find(opt => opt.value === row.required_lookup_value_id);
    if (s) row.description = s.label.split(' (')[0];
  } else if ((row.requirement_type === 'certification' || row.requirement_type === 'driving_license') && row.required_lookup_value_id) {
    const c = certCatalogOptions.find(opt => opt.value === row.required_lookup_value_id);
    if (c) row.description = c.label.split(' (')[0];
  } else if (row.requirement_type === 'language' && row.required_lookup_value_id) {
    const l = languageCatalogOptions.find(opt => opt.value === row.required_lookup_value_id);
    if (l) row.description = `${l.label.split(' (')[0]} (Fluent Proficiency)`;
  } else if (row.requirement_type === 'qualification' && row.field_of_study_id) {
    const f = fieldOfStudyOptions.find(opt => opt.value === row.field_of_study_id);
    if (f) row.description = `BSc / BA in ${f.label.split(' (')[0]}`;
  }
};

// ─── Sub-table Actions ───
const addRequirementRow = () => {
  const newId = Date.now();
  requirementsList.value.push({
    id: newId,
    requirement_type: 'qualification',
    required_lookup_value_id: null,
    field_of_study_id: null,
    description: '',
    min_value: '',
    max_value: '',
    is_mandatory: true,
    weight: ''
  });
  showToast('New requirement row added.');
};

const removeReqRow = (id: number) => {
  requirementsList.value = requirementsList.value.filter(r => r.id !== id);
  selectedReqIds.value = selectedReqIds.value.filter(rid => rid !== id);
  showToast('Requirement removed.');
};

const handleBatchDeleteReqs = () => {
  const toDelete = new Set(selectedReqIds.value);
  requirementsList.value = requirementsList.value.filter(r => !toDelete.has(r.id));
  selectedReqIds.value = [];
  showToast('Selected requirements deleted.');
};

const activeReqIndex = ref<number>(-1);

const openReqModal = (row: PositionRequirementRow) => {
  activeReqRow.value = row;
  activeReqIndex.value = requirementsList.value.findIndex(r => r.id === row.id);
  showReqModal.value = true;
};

const closeReqModal = () => {
  showReqModal.value = false;
  activeReqRow.value = null;
  activeReqIndex.value = -1;
};

const reqModalTitle = computed(() => {
  return `Position Requirement (Row ${activeReqIndex.value + 1})`;
});

const isFirstReqRow = computed(() => activeReqIndex.value <= 0);
const isLastReqRow = computed(() => activeReqIndex.value >= requirementsList.value.length - 1);

const deleteModalReqRow = () => {
  if (activeReqIndex.value < 0 || activeReqIndex.value >= requirementsList.value.length) return;
  requirementsList.value.splice(activeReqIndex.value, 1);
  if (requirementsList.value.length === 0) {
    closeReqModal();
  } else {
    activeReqIndex.value = Math.min(activeReqIndex.value, requirementsList.value.length - 1);
    activeReqRow.value = requirementsList.value[activeReqIndex.value];
  }
  showToast('Row deleted.');
};

const moveReqRowUp = () => {
  const idx = activeReqIndex.value;
  if (idx <= 0) return;
  const temp = requirementsList.value[idx];
  requirementsList.value[idx] = requirementsList.value[idx - 1];
  requirementsList.value[idx - 1] = temp;
  activeReqIndex.value = idx - 1;
};

const moveReqRowDown = () => {
  const idx = activeReqIndex.value;
  if (idx >= requirementsList.value.length - 1) return;
  const temp = requirementsList.value[idx];
  requirementsList.value[idx] = requirementsList.value[idx + 1];
  requirementsList.value[idx + 1] = temp;
  activeReqIndex.value = idx + 1;
};

const duplicateModalReqRow = () => {
  const idx = activeReqIndex.value;
  if (!activeReqRow.value) return;
  const clone = JSON.parse(JSON.stringify(activeReqRow.value));
  clone.id = Date.now();
  requirementsList.value.splice(idx + 1, 0, clone);
  activeReqIndex.value = idx + 1;
  activeReqRow.value = clone;
  showToast('Row duplicated.');
};

const insertReqRowAbove = () => {
  const idx = activeReqIndex.value;
  const newRow: PositionRequirementRow = {
    id: Date.now(),
    requirement_type: 'skill',
    required_lookup_value_id: null,
    min_value: '',
    is_mandatory: true,
    weight: '',
    description: '',
    field_of_study_id: null
  };
  requirementsList.value.splice(idx, 0, newRow);
  activeReqIndex.value = idx;
  activeReqRow.value = newRow;
  showToast('New row inserted above.');
};

const insertReqRowBelow = () => {
  const idx = activeReqIndex.value;
  const newRow: PositionRequirementRow = {
    id: Date.now(),
    requirement_type: 'skill',
    required_lookup_value_id: null,
    min_value: '',
    is_mandatory: true,
    weight: '',
    description: '',
    field_of_study_id: null
  };
  requirementsList.value.splice(idx + 1, 0, newRow);
  activeReqIndex.value = idx + 1;
  activeReqRow.value = newRow;
  showToast('New row inserted below.');
};

// Total scoring weight
const totalWeight = computed(() => {
  return requirementsList.value.reduce((sum, r) => sum + (Number(r.weight) || 0), 0);
});

// ─── Problems to fix before saving ───
const fieldErrors = ref<Record<string, string>>({});

const collectErrors = (): Record<string, string> => {
  const errors: Record<string, string> = {};
  if (!form.value.entity_id) errors.entity_id = 'Owning Entity is required.';
  if (!form.value.job_title_id) errors.job_title_id = 'Job Title is required.';
  if (!form.value.job_level_id) errors.job_level_id = 'Seniority Level is required.';
  if (!form.value.organization_unit_id) errors.organization_unit_id = 'Organization Unit is required.';
  if (!form.value.job_grade_id) errors.job_grade_id = 'Job Grade is required.';
  if (!Number(form.value.authorized_headcount)) {
    errors.authorized_headcount = 'Authorized Headcount is required.';
  }
  return errors;
};

// Requirement types whose value comes from a catalogue, picked in the row popup
const CATALOGUE_TYPES = ['skill', 'certification', 'driving_license', 'language'];

// One problem per incomplete requirement row
const collectRequirementProblems = (): ChecklistProblem[] =>
  requirementsList.value.flatMap((row, idx) => {
    const missing: { key: string; text: string }[] = [];
    if (!row.requirement_type) {
      missing.push({ key: 'requirement_type', text: 'select a requirement type' });
    }
    if (CATALOGUE_TYPES.includes(row.requirement_type) && !row.required_lookup_value_id) {
      missing.push({ key: 'catalogue', text: 'select a catalogue value' });
    }
    if (!row.description.trim()) missing.push({ key: 'description', text: 'enter a description' });
    if (missing.length === 0) return [];
    return [
      {
        id: `requirement-${row.id}`,
        text: `Line ${idx + 1}: ${missing.map((m) => m.text).join(', ')}.`,
        go: () => {
          activeTab.value = 'requirements';
          isRequirementsOpen.value = true;
          if (missing[0].key === 'catalogue') {
            openReqModal(row);
            focusProblemTarget('[data-problem="requirement-catalogue"]');
          } else {
            focusProblemTarget(...rowTargets('requirements', idx, missing[0].key));
          }
        }
      }
    ];
  });

const {
  items: problemItems,
  isOpen: hasProblems,
  check: checkProblems,
  clear: clearProblems,
  goTo: goToProblem
} = useProblemChecklist(() => [
  ...fieldProblems(collectErrors(), () => {
    activeTab.value = 'position';
  }),
  ...collectRequirementProblems()
]);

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

// ─── Global Save & Clear ───
const handleSave = () => {
  if (!validateForm()) return;

  const selectedTitle = jobTitleOptions.find(t => t.value === form.value.job_title_id);
  const selectedLevel = jobLevelOptions.find(l => l.value === form.value.job_level_id);
  const titleName = selectedTitle ? selectedTitle.label.split(' (')[0] : 'Position Seat';
  const levelName = selectedLevel ? selectedLevel.label.split(' (')[0] : 'Officer';

  isSaved.value = true;
  showToast(`Job Position "${titleName} — ${levelName}" saved with ${requirementsList.value.length} requirements.`);

  setTimeout(() => {
    router.push('/hr/job-positions');
  }, 1200);
};

const clearForm = () => {
  form.value = {
    job_title_id: '',
    job_level_id: '',
    entity_id: '',
    organization_unit_id: '',
    job_grade_id: '',
    reports_to_position_id: null,
    authorized_headcount: '',
    is_key_position: false,
    guarantee_required_amount: '',
    description: ''
  };
  requirementsList.value = [];
  selectedReqIds.value = [];
  isSaved.value = false;
  fieldErrors.value = {};
  clearProblems();
  showToast('Form cleared.');
};

const showToast = (msg: string) => {
  toast.success(msg);
};

// ─── Mounted: Hydrate from Route Query if navigated from Quick Create ───
onMounted(() => {
  if (route.query.title_id) form.value.job_title_id = Number(route.query.title_id);
  if (route.query.level_id) form.value.job_level_id = Number(route.query.level_id);
  if (route.query.entity_id) form.value.entity_id = Number(route.query.entity_id);
  if (route.query.unit_id) form.value.organization_unit_id = Number(route.query.unit_id);
  if (route.query.grade_id) form.value.job_grade_id = Number(route.query.grade_id);
  if (route.query.reports_to_id) form.value.reports_to_position_id = Number(route.query.reports_to_id);
  if (route.query.headcount) form.value.authorized_headcount = Number(route.query.headcount);
});
</script>

<template>
  <div class="job-position-create-page">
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

    <ProblemChecklist
      v-if="hasProblems"
      :items="problemItems"
      action-label="Save"
      @select="goToProblem"
      @action="handleSave"
      @close="clearProblems"
    />

    <!-- Capsule Tabs Navigation Standard (<BaseTabs />) -->
    <div class="create-tabs-wrapper">
      <BaseTabs 
        v-model="activeTab"
        :tabs="tabs"
        size="md"
      />
    </div>

    <!-- ══════════════════════════════════════════════════════════════ -->
    <!-- TAB 1: POSITION DETAIL (JobPosition lines 1152–1176)           -->
    <!-- ══════════════════════════════════════════════════════════════ -->
    <div v-show="activeTab === 'position'" class="tab-content-container">
      <div class="clean-card">
        <!-- Row 1: 3 columns (gap: 16px) -->
        <div class="form-grid-3">
          <!-- Owning Entity: FK entity_id (Schema line 1157) -->
          <FormEntitySelect
            label="Owning Entity"
            v-model="form.entity_id"
            :error="fieldErrors.entity_id"
            data-problem="entity_id"
            placeholder="Select Entity"
            :options="entityOptions"
            required
          />

          <!-- Job Title: FK job_title_id -->
          <FormSelect
            label="Job Title"
            v-model="form.job_title_id"
            :error="fieldErrors.job_title_id"
            data-problem="job_title_id"
            placeholder="Select Title"
            :options="jobTitleOptions"
            required
          />

          <!-- Seniority Level: FK job_level_id -->
          <FormSelect
            label="Seniority Level"
            v-model="form.job_level_id"
            :error="fieldErrors.job_level_id"
            data-problem="job_level_id"
            placeholder="Select Level"
            :options="jobLevelOptions"
            required
          />
        </div>

        <!-- Row 2: 3 columns (gap: 16px) -->
        <div class="form-grid-3">
          <!-- Organization Unit Placement: FK organization_unit_id -->
          <FormSelect
            label="Organization Unit"
            v-model="form.organization_unit_id"
            :error="fieldErrors.organization_unit_id"
            data-problem="organization_unit_id"
            placeholder="Select Unit"
            :options="orgUnitOptions"
            required
          />

          <!-- Job Grade: FK job_grade_id -->
          <FormSelect
            label="Job Grade"
            v-model="form.job_grade_id"
            :error="fieldErrors.job_grade_id"
            data-problem="job_grade_id"
            placeholder="Select Grade"
            :options="jobGradeOptions"
            required
          />

          <!-- Authorized Headcount -->
          <FormInput
            label="Authorized Headcount"
            v-model="form.authorized_headcount"
            :error="fieldErrors.authorized_headcount"
            data-problem="authorized_headcount"
            type="number"
            required
          />
        </div>

        <!-- Row 3: 2 columns matching 3-col width (gap: 16px) -->
        <div class="form-grid-3">
          <!-- Reports To Position: FK reports_to_position_id -->
          <FormSelect
            label="Reports to Position"
            v-model="form.reports_to_position_id"
            placeholder="Select Position"
            :options="reportsToOptions"
          />

          <!-- Guarantee / Surety Row (Cashier / Storekeeper surety bonds) -->
          <FormInput
            label="Guarantee Required Amount (ETB)"
            v-model="form.guarantee_required_amount"
            type="number"
          />
        </div>

        <!-- Row 4: Key Succession Position Checkbox (Title & Description) -->
        <div class="checkbox-row">
          <FormCheckbox
            v-model="form.is_key_position"
            label="Key Succession Position"
            description="Designates this position as critical, flagging it in enterprise succession coverage audits if vacant without designated successors."
          />
        </div>
      </div>
    </div>

    <!-- ══════════════════════════════════════════════════════════════ -->
    <!-- TAB 2: REQUIREMENTS (JobPositionRequirement lines 1177–1201)   -->
    <!-- ══════════════════════════════════════════════════════════════ -->
    <div v-show="activeTab === 'requirements'" class="tab-content-container">
      <div class="clean-card">
        <!-- Accordion Title -->
        <div 
          class="section-accordion-header" 
          @click="isRequirementsOpen = !isRequirementsOpen"
        >
          <div class="accordion-title-left">
            <span class="accordion-title-text">Position Qualification & Skill Requirements</span>
            <span class="badge-count">{{ requirementsList.length }} Requirements</span>
            <span v-if="totalWeight > 0" class="badge-weight tabular-nums">Weight: {{ totalWeight }}%</span>
          </div>
          <ChevronDown 
            :size="15" 
            class="accordion-chevron"
            :class="{ 'rotate-180': !isRequirementsOpen }" 
          />
        </div>

        <div v-show="isRequirementsOpen" class="accordion-body-content mt-3">
          <!-- Dynamic Child Sub-Table -->
          <div class="child-table-wrapper" data-problem="requirements">
            <div class="table-scroll-x">
              <table class="child-table">
                <thead>
                  <tr class="child-table-header">
                    <th class="child-th child-th-check">
                      <FormCheckbox size="sm" :model-value="isAllReqsSelected" @update:model-value="toggleSelectAllReqs" aria-label="Select row" />
                    </th>
                    <th class="child-th child-th-no">No.</th>
                    <th class="child-th" style="width: 170px;">Requirement Type</th>
                    <th class="child-th">Description / Specification</th>
                    <th class="child-th" style="width: 120px;">Min Threshold</th>
                    <th class="child-th text-center" style="width: 110px;">Mandatory</th>
                    <th class="child-th" style="width: 110px;">Weight (%)</th>
                    <th class="child-th child-th-col-icon">
                      <IconColumnSolid :size="13" class="col-icon-solid" />
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr 
                    v-for="(row, idx) in requirementsList" 
                    :key="row.id" 
                    :data-row-index="idx"
                    class="child-table-row"
                    :class="{ 'child-row-selected': selectedReqIds.includes(row.id) }"
                  >
                    <td class="child-td child-td-check">
                      <FormCheckbox size="sm" :model-value="selectedReqIds.includes(row.id)" @update:model-value="toggleReqSelection(row.id)" aria-label="Select row" />
                    </td>
                    <td class="child-td child-td-no">{{ idx + 1 }}</td>

                    <!-- Requirement Type (all 9 options from Schema line 1181) -->
                    <td class="child-td" :data-cell-row="idx" data-cell-key="requirement_type">
                      <FormSelect
                        v-model="row.requirement_type"
                        :options="requirementTypeOptions.map(opt => ({ value: opt.value, label: opt.label.split(' (')[0] }))"
                        variant="cell"
                        placeholder="Select Type"
                        @update:model-value="() => onReqTypeChange(row)"
                      />
                    </td>

                    <!-- Description / Specification -->
                    <td class="child-td" :data-cell-row="idx" data-cell-key="description">
                      <input 
                        type="text" 
                        v-model="row.description" 
                        class="child-inline-input"
                      />
                    </td>

                    <!-- Min Threshold -->
                    <td class="child-td">
                      <input 
                        type="number" 
                        v-model="row.min_value" 
                        class="child-inline-input"
                      />
                    </td>

                    <!-- Mandatory Checkbox -->
                    <td class="child-td text-center">
                      <FormToggle size="sm" v-model="row.is_mandatory" aria-label="Toggle option" />
                    </td>

                    <!-- Scoring Weight -->
                    <td class="child-td">
                      <input 
                        type="number" 
                        v-model.number="row.weight" 
                        class="child-inline-input"
                      />
                    </td>

                    <!-- Action Buttons -->
                    <td class="child-td child-td-actions">
                      <div class="row-actions-group">
                        <button 
                          type="button" 
                          class="btn-row-expand" 
                          title="Expand Details" 
                          @click="openReqModal(row)"
                        >
                          <Maximize2 :size="13" />
                        </button>
                        <button 
                          type="button" 
                          class="btn-row-remove" 
                          title="Remove" 
                          @click="removeReqRow(row.id)"
                        >
                          <Trash2 :size="13" />
                        </button>
                      </div>
                    </td>
                  </tr>

                  <!-- Empty State -->
                  <tr v-if="requirementsList.length === 0">
                    <td colspan="8" class="child-td-empty">
                      <span>No Row</span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <!-- Bottom Action: + Add Row -->
          <div class="add-row-action-bar">
            <button 
              type="button" 
              class="btn-add-row" 
              @click="addRequirementRow"
            >
              <Plus :size="13" />
              <span>Add Row</span>
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Floating Batch Action Bar -->
    <TableFloatingBar 
      :count="selectedReqIds.length" 
      @delete="handleBatchDeleteReqs"
      @close="selectedReqIds = []"
      @clear="selectedReqIds = []" 
    />

    <!-- EXPAND ROW MODAL (Standard Haleta ERP Pattern) -->
    <BaseModal
      :show="!!(showReqModal && activeReqRow)"
      :title="reqModalTitle"
      size="lg"
      @close="closeReqModal"
    >
      <div v-if="activeReqRow" class="row-modal-body">
          <div class="modal-form-grid">
            <!-- 1. Requirement Type (FK requirement_type_lookup_value_id: All 9 options from Schema line 1181) -->
            <div class="modal-form-group">
              <FormSelect
                v-model="activeReqRow.requirement_type"
                label="Requirement Type"
                required
                :options="requirementTypeOptions"
                placeholder="Select Type"
                @update:model-value="() => activeReqRow && onReqTypeChange(activeReqRow)"
              />
            </div>

            <!-- Scoring Weight -->
            <div class="modal-form-group">
              <FormInput
                v-model="activeReqRow.weight"
                label="Scoring Weight (0–100%)"
                type="number"
              />
            </div>

            <!-- 2. Catalogue Value Selector (FK required_lookup_value_id): Skill Catalogue -->
            <div v-if="activeReqRow.requirement_type === 'skill'" class="modal-form-group col-span-2">
              <FormSelect
                v-model="activeReqRow.required_lookup_value_id"
                data-problem="requirement-catalogue"
                label="Catalogue Value (SKILL_CATALOG)"
                required
                :options="skillCatalogOptions"
                placeholder="Select Skill from SKILL_CATALOG"
                hint="Joins PartySkill.skill_lookup_value_id for candidate matching and talent gap analysis."
                @update:model-value="() => activeReqRow && syncCatalogueDescription(activeReqRow)"
              />
            </div>

            <!-- 2. Catalogue Value Selector (FK required_lookup_value_id): Certification Catalogue -->
            <div v-else-if="activeReqRow.requirement_type === 'certification' || activeReqRow.requirement_type === 'driving_license'" class="modal-form-group col-span-2">
              <FormSelect
                v-model="activeReqRow.required_lookup_value_id"
                data-problem="requirement-catalogue"
                label="Catalogue Value (CERTIFICATION_CATALOG)"
                required
                :options="certCatalogOptions"
                placeholder="Select Certification / License from CERTIFICATION_CATALOG"
                hint="Joins PartyCertification.certification_lookup_value_id for applicant credential verification."
                @update:model-value="() => activeReqRow && syncCatalogueDescription(activeReqRow)"
              />
            </div>

            <!-- 2. Catalogue Value Selector (FK required_lookup_value_id): Language Catalogue -->
            <div v-else-if="activeReqRow.requirement_type === 'language'" class="modal-form-group col-span-2">
              <FormSelect
                v-model="activeReqRow.required_lookup_value_id"
                data-problem="requirement-catalogue"
                label="Catalogue Value (LANGUAGE_CATALOG)"
                required
                :options="languageCatalogOptions"
                placeholder="Select Language from LANGUAGE_CATALOG"
                hint="Joins PartyLanguage.language_lookup_value_id for linguistic proficiency evaluation."
                @update:model-value="() => activeReqRow && syncCatalogueDescription(activeReqRow)"
              />
            </div>

            <!-- Field of Study: FK field_of_study_id for Academic Qualification -->
            <div v-else-if="activeReqRow.requirement_type === 'qualification'" class="modal-form-group col-span-2">
              <FormSelect
                v-model="activeReqRow.field_of_study_id"
                label="Field of Study Discipline (FK field_of_study_id)"
                :options="fieldOfStudyOptions"
                placeholder="Select Academic Field of Study"
                hint="Joins PartyQualification.field_of_study_id for educational qualification matching."
                @update:model-value="() => activeReqRow && syncCatalogueDescription(activeReqRow)"
              />
            </div>

            <!-- Specification / Description (description jsonb) -->
            <div class="modal-form-group col-span-2">
              <FormInput
                v-model="activeReqRow.description"
                label="Requirement Name / Specification (description jsonb)"
                type="text"
                required
              />
            </div>

            <!-- Adaptive Thresholds (min_value & max_value) -->
            <div class="modal-form-group">
              <FormInput
                v-model="activeReqRow.min_value"
                :label="activeReqRow.requirement_type === 'experience_years' ? 'Minimum Experience (Years)' : activeReqRow.requirement_type === 'age_min' ? 'Minimum Age (Years)' : (activeReqRow.requirement_type === 'skill' || activeReqRow.requirement_type === 'language') ? 'Min Proficiency Level (1-4)' : 'Minimum Threshold (min_value)'"
                type="number"
              />
            </div>

            <div class="modal-form-group">
              <FormInput
                v-model="activeReqRow.max_value"
                :label="activeReqRow.requirement_type === 'age_max' ? 'Maximum Age Threshold (Years)' : 'Maximum Threshold (max_value)'"
                type="number"
              />
            </div>

            <!-- Mandatory Checkbox with Rule 5 Title & Business Description -->
            <div class="modal-form-group col-span-2 mt-2">
              <FormCheckbox
                v-model="activeReqRow.is_mandatory"
                label="Mandatory Requirement (is_mandatory: Must Have)"
                description="When enabled, applicant matching hard-filters applications lacking this requirement before scoring. Nice-to-have requirements contribute only to ranking weight."
              />
            </div>
          </div>
        </div>

        <div class="row-modal-footer">
          <button type="button" class="btn-modal-delete" @click="deleteModalReqRow">
            Delete
          </button>
          <div class="row-modal-actions-right">
            <button 
              type="button" 
              class="btn-modal-ctrl-icon" 
              :disabled="isLastReqRow" 
              @click="moveReqRowDown" 
              title="Move Down"
            >
              <ArrowDown :size="15" />
            </button>
            <button 
              type="button" 
              class="btn-modal-ctrl-icon" 
              :disabled="isFirstReqRow" 
              @click="moveReqRowUp" 
              title="Move Up"
            >
              <ArrowUp :size="15" />
            </button>
            <button 
              type="button" 
              class="btn-modal-ctrl-action" 
              @click="duplicateModalReqRow"
            >
              <Copy :size="13" />
              <span>Duplicate Row</span>
            </button>
            <button 
              type="button" 
              class="btn-modal-ctrl-action" 
              @click="insertReqRowAbove"
            >
              <Plus :size="13" />
              <span>Insert Above</span>
            </button>
            <button 
              type="button" 
              class="btn-modal-ctrl-action" 
              @click="insertReqRowBelow"
            >
              <Plus :size="13" />
              <span>Insert Below</span>
            </button>
          </div>
        </div>
    </BaseModal>
  </div>
</template>

<style scoped>
.job-position-create-page {
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: var(--alias-spacing-3xl, 24px);
  box-sizing: border-box;
}

/* Top Header Bar */
.create-header-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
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
  color: var(--alias-color-text-disabled, #a1a1a1);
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
  gap: var(--alias-spacing-md, 8px);
}

.btn-clear-action {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 38px;
  padding: 0 16px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  color: var(--alias-color-text-secondary, #404040);
  border-radius: 8px;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-clear-action:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
}

.btn-save-action {
  display: inline-flex;
  align-items: center;
  height: 38px;
  padding: 0 24px;
  background-color: var(--alias-color-background-brand-blue, #0b529c);
  color: #ffffff;
  border: none;
  border-radius: 8px;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-save-action:hover {
  background-color: var(--alias-color-background-brand-blue-hover, #0d457f);
}

/* Tabs */
.create-tabs-wrapper {
  display: flex;
  align-items: center;
}

.tab-content-container {
  display: flex;
  flex-direction: column;
  gap: var(--alias-spacing-3xl, 24px);
}

.clean-card {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-xl, 16px);
  padding: var(--alias-spacing-3xl, 24px);
  box-shadow: 0 1px 2px rgba(10, 13, 18, 0.05);
  display: flex;
  flex-direction: column;
  gap: var(--alias-spacing-2xl, 20px);
}

.checkbox-row {
  margin-top: 4px;
  max-width: 520px;
}

.section-title-box {
  margin-bottom: 16px;
}

.section-title {
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  margin: 0;
}

.form-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--alias-spacing-2xl, 20px) var(--alias-spacing-xl, 16px);
}

@media (max-width: 900px) {
  .form-grid-3 {
    grid-template-columns: 1fr;
  }
}

.field-helper-note {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  margin: 6px 0 0 0;
}

.gc-field-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

/* Rich Editor */
.rich-editor-container {
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  overflow: hidden;
  margin-top: 6px;
}

.editor-toolbar {
  display: flex;
  align-items: center;
  gap: 4px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  padding: 6px 10px;
}

.toolbar-dropdown {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-secondary, #404040);
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 4px;
}

.toolbar-dropdown:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
}

.toolbar-divider {
  width: 1px;
  height: 18px;
  background-color: var(--alias-color-background-tertiary, #e5e5e5);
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
  background: transparent;
  border: none;
  border-radius: 4px;
  color: var(--alias-color-text-secondary, #404040);
  font-size: var(--qmt-font-size-xs, 11px);
  cursor: pointer;
}

.editor-icon-btn:hover {
  background-color: var(--alias-color-background-tertiary, #e5e5e5);
}

.editor-color-box {
  width: 16px;
  height: 16px;
  background-color: var(--alias-color-text-secondary, #404040);
  border: 1px solid var(--alias-color-border-primary, #d4d4d4);
  border-radius: 3px;
  margin: 0 4px;
  cursor: pointer;
}

.editor-textarea {
  width: 100%;
  border: none;
  outline: none;
  padding: 12px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  box-sizing: border-box;
  font-family: inherit;
  resize: vertical;
}

.editor-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 12px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.char-count-pill {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.editor-resize-handle {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-disabled, #a1a1a1);
  cursor: se-resize;
  user-select: none;
}

/* Accordion Section */
.section-accordion-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  cursor: pointer;
  user-select: none;
}

.accordion-title-left {
  display: flex;
  align-items: center;
  gap: 8px;
}

.accordion-title-text {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.badge-count {
  background: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-tertiary, #737373);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  padding: 2px 8px;
  border-radius: 9999px;
}

.badge-weight {
  background: var(--alias-color-background-success-surface, #ecfdf5);
  color: var(--alias-color-text-success, #007a55);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 9999px;
}

.accordion-chevron {
  color: var(--alias-color-text-tertiary, #a1a1a1);
  transition: transform 0.2s ease;
}

/* Sub-Table */
.child-table-wrapper {
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  overflow: hidden;
  margin-top: 12px;
}

.child-table {
  width: 100%;
  border-collapse: collapse;
}

.child-table-header {
  background-color: var(--alias-color-background-primary, #fafafa);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.child-th {
  height: 34px;
  padding: 6px 12px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
  text-align: left;
}

.child-th-check {
  width: 40px;
  text-align: center;
}

.child-th-no {
  width: 50px;
  text-align: center;
}

.child-th-col-icon {
  width: 70px;
  text-align: center;
}

.child-table-row {
  height: 42px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.child-table-row:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.child-row-selected {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.child-td {
  padding: 6px 12px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
}

.child-td-check, .child-td-no {
  text-align: center;
}

.child-inline-select, .child-inline-input {
  height: 32px;
  padding: 0 8px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 6px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  background: var(--alias-color-background-surface-elevated, #ffffff);
  outline: none;
  width: 100%;
  box-sizing: border-box;
}

.child-inline-select:focus, .child-inline-input:focus {
  border-color: var(--alias-color-background-brand-blue, #0b529c);
}

.custom-checkbox {
  width: 16px;
  height: 16px;
  cursor: pointer;
  accent-color: var(--alias-color-background-brand-blue, #0b529c);
  border-radius: 4px;
}

.row-actions-group {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
}

.btn-row-expand, .btn-row-remove {
  width: 24px;
  height: 24px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: none;
  background: transparent;
  border-radius: 4px;
  cursor: pointer;
  color: var(--alias-color-text-tertiary, #a1a1a1);
}

.btn-row-expand:hover {
  background-color: var(--alias-color-background-info-subtle, #dff2fe);
  color: var(--alias-color-text-info, #0069a8);
}

.btn-row-remove:hover {
  background-color: var(--alias-color-background-error-subtle, #ffe2e2);
  color: var(--alias-color-icon-error, #e7000b);
}

.child-td-empty {
  text-align: center;
  padding: 24px 0;
  color: var(--alias-color-text-tertiary, #737373);
  font-size: var(--qmt-font-size-sm, 13px);
}

.add-row-action-bar {
  margin-top: 10px;
}

.btn-add-row {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 12px;
  border: 1px dashed var(--alias-color-border-primary, #d4d4d4);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  color: var(--alias-color-text-secondary, #404040);
  border-radius: 6px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  cursor: pointer;
}

.btn-add-row:hover {
  border-color: var(--alias-color-background-brand-blue, #0b529c);
  color: var(--alias-color-text-brand-primary, #0b529c);
}

/* Expand Modal (Haleta Standard from EmployeeCreate) */
.row-modal-overlay {
  position: fixed;
  inset: 0;
  background-color: rgba(10, 13, 18, 0.45);
  display: flex;
  align-items: flex-start;
  justify-content: center;
  z-index: 100;
  padding: var(--qmt-modal-top-offset, clamp(48px, 7vh, 72px)) 24px var(--qmt-modal-bottom-offset, 40px);
}

.row-modal-container {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border-radius: 12px;
  width: 100%;
  max-width: 600px;
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1);
  overflow: hidden;
  max-height: var(--qmt-modal-max-height, calc(100vh - 112px));
  display: flex;
  flex-direction: column;
}

.row-modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 18px 24px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.row-modal-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.btn-modal-close {
  border: none;
  background: transparent;
  color: var(--alias-color-text-tertiary, #a1a1a1);
  cursor: pointer;
}

.row-modal-body {
  padding: 20px 24px;
}

.modal-form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
}

.col-span-2 {
  grid-column: span 2;
}

.modal-form-group {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.modal-field-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.required-star {
  color: var(--alias-color-text-error, #e7000b);
}

.row-modal-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--qmt-modal-footer-padding, 12px 24px);
  background-color: var(--alias-color-background-primary, #fafafa);
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.btn-modal-delete {
  height: var(--qmt-button-sm-height, 32px);
  background-color: var(--qmt-button-error-bg, #e7000b);
  color: #ffffff;
  border: 1px solid var(--qmt-button-error-border, #e7000b);
  border-radius: 8px;
  padding: 0 var(--qmt-button-sm-padding-x, 12px);
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: background-color 0.15s ease;
}
.btn-modal-delete:hover {
  background-color: var(--qmt-button-error-bg-hover, #c10007);
}

.row-modal-actions-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.btn-modal-ctrl-icon {
  width: var(--qmt-button-sm-height, 32px);
  height: var(--qmt-button-sm-height, 32px);
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-primary, #d4d4d4);
  border-radius: 8px;
  color: var(--alias-color-text-secondary, #404040);
  cursor: pointer;
  transition: all 0.15s ease;
}
.btn-modal-ctrl-icon:hover:not(:disabled) {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-secondary, #404040);
}
.btn-modal-ctrl-icon:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.btn-modal-ctrl-action {
  height: var(--qmt-button-sm-height, 32px);
  padding: 0 var(--qmt-button-sm-padding-x, 12px);
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-primary, #d4d4d4);
  border-radius: 8px;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  cursor: pointer;
  transition: all 0.15s ease;
}
.btn-modal-ctrl-action:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-secondary, #404040);
  border-color: var(--alias-color-border-primary, #d4d4d4);
}

.field-helper-hint {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  margin-top: 3px;
}
</style>
