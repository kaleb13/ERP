<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import {
  ChevronRight, ChevronDown, X, Check,
  Image as ImageIcon, User, Briefcase, Landmark,
  GraduationCap, ShieldCheck, Heart, Calendar,
  Upload, PenTool, Info, Plus,
  Trash2, Table, Expand, Copy,
  ArrowDown, ArrowUp, ShieldAlert, MapPin,
  MoreVertical, FileText, HelpCircle
} from 'lucide-vue-next';;
import BaseTabs from '../../components/BaseTabs.vue';
import BaseButton from '../../components/BaseButton.vue';
import FormInput from '../../components/FormInput.vue';
import FormSelect from '../../components/FormSelect.vue';
import FormCheckbox from '../../components/FormCheckbox.vue';
import FormFileUpload, { type SelectedSingleFilePayload } from '../../components/FormFileUpload.vue';
import FormCombobox, { type ComboboxOption } from '../../components/FormCombobox.vue';
import FormRichText from '../../components/FormRichText.vue';
import TableFloatingBar from '../../components/TableFloatingBar.vue';
import SaveStateBadge from '../../components/SaveStateBadge.vue';
import AppBreadcrumb from '../../components/AppBreadcrumb.vue';
import AppButton from '../../components/AppButton.vue';
import DynamicSubTable, { type DynamicTableColumn } from '../../components/DynamicSubTable.vue';
import BaseBadge from '../../components/BaseBadge.vue';
import BadgeGroup from '../../components/BadgeGroup.vue';

const router = useRouter();
const route = useRoute();

// â”€â”€â”€ Breadcrumb Navigation â”€â”€â”€
const breadcrumbItems = [
  { label: 'Employee Directory', to: '/hr/employees' },
  { label: 'Create Employee' }
];

// â”€â”€â”€ Document State â”€â”€â”€
const isSaved = ref(false);
const isVerifying = ref(false);
const isIdVerified = ref(false);
const fileInput = ref<HTMLInputElement | null>(null);
const sigFileName = ref('');
const guaranteeFileName = ref('');
const medicalFileInput = ref<HTMLInputElement | null>(null);

// â”€â”€â”€ Active Tab (6 Standard Unified Domains) â”€â”€â”€
type TabId = 'personal' | 'job' | 'compensation' | 'credentials' | 'compliance' | 'family';
const activeTab = ref<TabId>('personal');

const tabs = [
  { id: 'personal' as const, label: 'Personal', icon: User },
  { id: 'job' as const, label: 'Employment', icon: Briefcase },
  { id: 'compensation' as const, label: 'Compensation', icon: Landmark },
  { id: 'credentials' as const, label: 'Qualifications', icon: GraduationCap },
  { id: 'compliance' as const, label: 'Compliance', icon: ShieldCheck },
  { id: 'family' as const, label: 'Family', icon: Heart }
];

// â”€â”€â”€ Master Form State â”€â”€â”€
const form = ref({
  // Avatar & Specimen
  avatar: '',
  signature: '',

  // National ID
  fayda_id: '',

  // Personal Names & Contact
  first_name: '',
  middle_name: '',
  last_name: '',
  phone: '',
  personal_email: '',
  work_email: '',

  // Demographics
  gender: '',
  birth_date: '',
  birth_place: '',
  marital_status: '',
  blood_group: '',
  nationality_country: '',
  nationality_type: '',

  // Residential Address (PartyAddress)
  address_type: 'Residence / Primary Home',
  address_country: 'Ethiopia',
  residence_region: '',
  residence_subcity: '',
  residence_woreda: '',
  residence_kebele: '',
  residence_house_number: '',
  residence_line: '',
  residence_postal_code: '',
  address_effective_from: '',
  address_effective_to: '',

  // Organizational Placement & Hierarchy
  entity_id: '',
  department_name: '',
  job_title: '',
  work_location: '',
  reports_to: '',

  // Employment Lifecycle & Contract Terms
  employment_type: '',
  contract_type: '',
  hire_date: '',
  end_date: '',
  shift_pattern_id: '',
  is_working_days_only: false,
  weekly_hours: '40',
  probation_months: '0',
  probation_end_date: '',
  notice_period_days: '0',
  tin: '',
  pension_number: '',
  notes: '',

  // Remuneration & Package (Moved Grade & Steps here for unified UX)
  job_grade: '',
  job_grade_step: '',
  salary_structure: '',
  basic_amount: '',
  currency: 'ETB',
  payroll_group: '',
  salary_effective_date: '',
  salary_effective_until: '',
  transport_allowance: '',
  housing_allowance: '',
  compensation_supervisor: '',

  // Primary Salary Bank Account
  bank_name: '',
  branch_name: '',
  account_number: '',
  account_holder_name: '',
  has_secondary_bank: false,
  primary_split_percent: 80,
  secondary_bank_name: '',
  secondary_account_number: '',
  secondary_account_holder_name: '',
  secondary_branch_name: '',

  // Special Provisions & Workplace Safeguards (Compliance Tab)
  has_guarantor: false,
  guarantor_party_id: null as number | null,
  guarantor_name: '',
  guarantor_phone: '',
  guarantor_id_number: '',
  guarantor_relation: '',
  guarantee_purpose: '',
  guaranteed_amount: '',
  guarantor_employer_party_id: null as number | null,
  guarantor_employer: '',
  guarantor_monthly_income: '',
  guarantee_letter_ref_no: '',
  letter_agreement_date: '',
  coverage_start_date: '',
  coverage_end_date: '',
  guarantee_attachment: '',
  guarantor_notes: '',

  has_accessibility: false,
  disability_category: '',
  disability_severity: '',
  is_self_declared: false,
  affects_work_capacity: false,
  is_confidential: true,
  is_verified: false,
  medical_certificate_ref: '',
  medical_cert_attachment: '',
  accommodation_notes: ''
});

// â”€â”€â”€ Collapsible Sections State (Matching Screenshots) â”€â”€â”€
const sections = ref({
  // Tab 1: Personal
  demographics: false,
  residenceAddress: false,
  remarksSignature: false,

  // Tab 2: Employment
  orgPlacement: false,
  contractDetails: false,
  statutoryRegistration: false,

  // Tab 3: Compensation
  remuneration: false,
  allowances: false,
  primaryBank: false,

  // Tab 4: Qualifications
  academicQualifications: false,
  professionalCertifications: false,
  priorWorkExperience: false,
  skillsLanguages: false,

  // Tab 5: Compliance
  regulatoryClearances: false,
  employeeGuarantor: false,
  workplaceAccessibility: false,

  // Tab 6: Family
  emergencyContacts: false,
  dependents: false
});

const toggleSection = (key: keyof typeof sections.value) => {
  sections.value[key] = !sections.value[key];
};

// â”€â”€â”€ Child Sub-Tables Data Models â”€â”€â”€

// â”€â”€â”€ Child Sub-Tables Data Models & Expand Modal System â”€â”€â”€
export type ChildTableType = 
  | 'academicQualifications' 
  | 'professionalCertifications' 
  | 'priorWorkExperiences' 
  | 'technicalSkills' 
  | 'spokenLanguages' 
  | 'regulatoryClearances' 
  | 'emergencyContactsList' 
  | 'dependentsList'
  | 'statutoryExemptionsList'
  | 'bankAccountsList'
  | 'salaryComponentsList'
  | 'addressesList';

export interface PartyAddressRow {
  id: number;
  selected: boolean;
  address_type: 'residence' | 'postal' | 'work' | 'emergency' | 'birth_place' | 'other';
  admin_unit: string;
  country?: string;
  region?: string;
  subcity_zone?: string;
  woreda?: string;
  line: string;
  house_number: string;
  kebele?: string;
  postal_code?: string;
  is_primary: boolean;
  effective_from?: string;
  effective_to?: string;
}

export interface EmployeeSalaryComponentRow {
  id: number;
  selected: boolean;
  component_name: string;
  calc_type: 'Fixed Amount' | 'Percentage of Basic';
  amount: number | string;
  percent?: number | string;
  payroll_formula?: string;
  effective_from?: string;
  effective_to?: string;
  order?: number;
}

export interface EmployeeBankAccountRow {
  id: number;
  selected: boolean;
  payment_provider: string;
  account_number: string;
  account_holder_name: string;
  branch_name: string;
  split_percent: number | string;
  is_primary: boolean;
}

export interface StatutoryExemptionRow {
  id: number;
  selected: boolean;
  rule_type: string;
  effective_from: string;
  effective_to: string;
  reason: string;
  approved_by: string;
}

export interface AcademicQualificationRow {
  id: number;
  selected: boolean;
  degree_level: string;
  field_of_study: string;
  awarding_institute: string;
  graduation_date: string;
  start_date: string;
  gpa: string;
}

export interface ProfessionalCertificationRow {
  id: number;
  selected: boolean;
  certification: string;
  issuing_institution: string;
  certificate_number: string;
  issued_date: string;
  expiry_date: string;
  verification_status: string;
}

export interface PriorWorkExperienceRow {
  id: number;
  selected: boolean;
  previous_employer: string;
  job_title: string;
  employment_type: string;
  start_date: string;
  end_date: string;
  reason_for_leaving: string;
  supervisor_reference: string;
  responsibilities: string;
  is_relevant: boolean;
}

export interface TechnicalSkillRow {
  id: number;
  selected: boolean;
  skill: string;
  proficiency: string;
  years_of_experience: number | string;
}

export interface SpokenLanguageRow {
  id: number;
  selected: boolean;
  language: string;
  fluency_level: string;
  is_native: boolean;
  speaking_level: string;
  listening_level: string;
  reading_level: string;
  writing_level: string;
}

export interface RegulatoryClearanceRow {
  id: number;
  selected: boolean;
  clearance_type: string;
  ref_number: string;
  issue_date: string;
  expiry_date: string;
  verification_status: string;
  verified_by?: string;
  notes: string;
}

export interface EmergencyContactRow {
  id: number;
  selected: boolean;
  full_name: string;
  phone: string;
  relationship: string;
  priority: number | string;
  city_location: string;
}

export interface DependentRow {
  id: number;
  selected: boolean;
  dependent_name: string;
  relationship: string;
  birth_date: string;
  is_beneficiary: boolean;
  benefit_notes: string;
}

// Reactive table arrays
const addressesList = ref<PartyAddressRow[]>([
  {
    id: 1,
    selected: false,
    address_type: 'residence',
    country: 'Ethiopia',
    region: 'Addis Ababa',
    subcity_zone: 'Bole Sub-City',
    woreda: 'Woreda 03',
    kebele: 'Kebele 01',
    line: 'Cameroon St., near Edna Mall',
    house_number: '214',
    postal_code: '',
    is_primary: true,
    effective_from: '2024-01-15',
    effective_to: '',
    admin_unit: 'Addis Ababa > Bole Sub-City > Woreda 03 > Kebele 01'
  }
]);
const academicQualifications = ref<AcademicQualificationRow[]>([
  {
    id: 1,
    selected: false,
    degree_level: "Bachelor's Degree",
    field_of_study: 'Accounting & Finance',
    awarding_institute: 'Addis Ababa University (AAU)',
    start_date: '2018-09-15',
    graduation_date: '2022-07-08',
    gpa: '3.75'
  }
]);
const professionalCertifications = ref<ProfessionalCertificationRow[]>([
  {
    id: 1,
    selected: false,
    certification: 'ACCA (Association of Chartered Certified Accountants)',
    issuing_institution: 'ACCA Global',
    certificate_number: 'ACCA-1188220',
    issued_date: '2023-06-15',
    expiry_date: '',
    verification_status: 'Valid / Cleared'
  }
]);
const priorWorkExperiences = ref<PriorWorkExperienceRow[]>([
  {
    id: 1,
    selected: false,
    previous_employer: 'Commercial Bank of Ethiopia',
    job_title: 'Junior Financial Analyst',
    employment_type: 'Permanent',
    start_date: '2022-08-01',
    end_date: '2024-05-30',
    reason_for_leaving: 'Career advancement',
    supervisor_reference: 'Dawit Tadesse (Senior Branch Manager)',
    responsibilities: 'Reconciled branch balances and audited daily cash flow statements.',
    is_relevant: true
  }
]);
const technicalSkills = ref<TechnicalSkillRow[]>([
  {
    id: 1,
    selected: false,
    skill: 'IFRS Reporting & Financial Accounting',
    proficiency: 'Advanced',
    years_of_experience: 4
  }
]);
const spokenLanguages = ref<SpokenLanguageRow[]>([
  {
    id: 1,
    selected: false,
    language: 'Amharic',
    fluency_level: 'Native',
    speaking_level: 'Native',
    listening_level: 'Native',
    reading_level: 'Native',
    writing_level: 'Native',
    is_native: true
  }
]);
const regulatoryClearances = ref<RegulatoryClearanceRow[]>([]);
const emergencyContactsList = ref<EmergencyContactRow[]>([]);
const dependentsList = ref<DependentRow[]>([]);
const statutoryExemptionsList = ref<StatutoryExemptionRow[]>([]);
const bankAccountsList = ref<EmployeeBankAccountRow[]>([
  {
    id: 1,
    selected: false,
    payment_provider: 'Commercial Bank of Ethiopia (CBE)',
    account_number: '1000234511209',
    account_holder_name: 'Abebe Kebede Wolde',
    branch_name: 'Bole Medhanealem Branch',
    split_percent: 100,
    is_primary: true
  }
]);
const salaryComponentsList = ref<EmployeeSalaryComponentRow[]>([
  {
    id: 1,
    selected: false,
    component_name: 'Transport Allowance',
    calc_type: 'Fixed Amount',
    amount: 2200,
    effective_from: '',
    effective_to: ''
  },
  {
    id: 2,
    selected: false,
    component_name: 'Housing Allowance',
    calc_type: 'Fixed Amount',
    amount: 3000,
    effective_from: '',
    effective_to: ''
  }
]);

// Factory for blank row models
const createBlankRow = (type: ChildTableType): any => {
  const id = Date.now() + Math.floor(Math.random() * 1000);
  switch (type) {
    case 'academicQualifications':
      return {
        id,
        selected: false,
        degree_level: "Bachelor's Degree",
        field_of_study: '',
        awarding_institute: '',
        graduation_date: '',
        start_date: '',
        gpa: ''
      };
    case 'professionalCertifications':
      return {
        id,
        selected: false,
        certification: '',
        issuing_institution: '',
        certificate_number: '',
        issued_date: '',
        expiry_date: '',
        verification_status: 'Valid / Cleared'
      };
    case 'priorWorkExperiences':
      return {
        id,
        selected: false,
        previous_employer: '',
        job_title: '',
        employment_type: 'Permanent',
        start_date: '',
        end_date: '',
        reason_for_leaving: '',
        supervisor_reference: '',
        responsibilities: '',
        is_relevant: true
      };
    case 'technicalSkills':
      return {
        id,
        selected: false,
        skill: '',
        proficiency: 'Intermediate',
        years_of_experience: 1
      };
    case 'spokenLanguages':
      return {
        id,
        selected: false,
        language: '',
        fluency_level: 'Fluent',
        is_native: false,
        speaking_level: 'Fluent',
        listening_level: 'Fluent',
        reading_level: 'Fluent',
        writing_level: 'Fluent'
      };
    case 'regulatoryClearances':
      return {
        id,
        selected: false,
        clearance_type: '',
        ref_number: '',
        issue_date: '',
        expiry_date: '',
        verification_status: 'Valid / Cleared',
        verified_by: '',
        notes: ''
      };
    case 'emergencyContactsList':
      return {
        id,
        selected: false,
        full_name: '',
        phone: '',
        relationship: '',
        priority: emergencyContactsList.value.length === 0 ? 1 : 2,
        city_location: ''
      };
    case 'dependentsList':
      return {
        id,
        selected: false,
        dependent_name: '',
        relationship: '',
        birth_date: '',
        is_beneficiary: true,
        benefit_notes: ''
      };
    case 'statutoryExemptionsList':
      return {
        id,
        selected: false,
        rule_type: '',
        effective_from: form.value.salary_effective_date || form.value.hire_date || '',
        effective_to: '',
        reason: '',
        approved_by: ''
      };
    case 'bankAccountsList':
      return {
        id,
        selected: false,
        payment_provider: '',
        account_number: '',
        account_holder_name: form.value.first_name ? `${form.value.first_name} ${form.value.middle_name || ''} ${form.value.last_name || ''}`.trim() : '',
        branch_name: '',
        split_percent: bankAccountsList.value.length === 0 ? 100 : 0,
        is_primary: bankAccountsList.value.length === 0
      };
    case 'salaryComponentsList':
      return {
        id,
        selected: false,
        component_name: 'Transport Allowance',
        calc_type: 'Fixed Amount',
        amount: '',
        payroll_formula: 'Default Component Formula',
        effective_from: '',
        effective_to: ''
      };
    case 'addressesList':
      return {
        id,
        selected: false,
        address_type: 'residence',
        country: 'Ethiopia',
        region: 'Addis Ababa',
        subcity_zone: '',
        woreda: '',
        kebele: '',
        line: '',
        house_number: '',
        postal_code: '',
        is_primary: addressesList.value.length === 0,
        effective_from: form.value.hire_date || new Date().toISOString().split('T')[0],
        effective_to: '',
        admin_unit: ''
      };
  }
};

// Add Row handlers
const addAddressItem = () => addressesList.value.push(createBlankRow('addressesList'));
const removeAddressItem = (index: number) => {
  addressesList.value.splice(index, 1);
};
const addAcademicQualification = () => academicQualifications.value.push(createBlankRow('academicQualifications'));
const addProfessionalCertification = () => professionalCertifications.value.push(createBlankRow('professionalCertifications'));
const addPriorWorkExperience = () => priorWorkExperiences.value.push(createBlankRow('priorWorkExperiences'));
const addTechnicalSkill = () => technicalSkills.value.push(createBlankRow('technicalSkills'));
const addSpokenLanguage = () => spokenLanguages.value.push(createBlankRow('spokenLanguages'));
const addRegulatoryClearance = () => regulatoryClearances.value.push(createBlankRow('regulatoryClearances'));
const addEmergencyContactPerson = () => emergencyContactsList.value.push(createBlankRow('emergencyContactsList'));
const addDependentItem = () => dependentsList.value.push(createBlankRow('dependentsList'));
const addStatutoryExemptionRow = () => statutoryExemptionsList.value.push(createBlankRow('statutoryExemptionsList'));
const addBankAccount = () => bankAccountsList.value.push(createBlankRow('bankAccountsList'));
const addSalaryComponent = () => salaryComponentsList.value.push(createBlankRow('salaryComponentsList'));

// â”€â”€â”€ Address Cards Repeater Helpers & Options â”€â”€â”€
const addressTypeOptions = [
  { value: 'residence', label: 'Residence / Primary Home' },
  { value: 'postal', label: 'Postal Address' },
  { value: 'work', label: 'Work Location' },
  { value: 'emergency', label: 'Emergency Domicile' },
  { value: 'birth_place', label: 'Place of Birth' },
  { value: 'other', label: 'Other Domicile' }
];

const addressCountryOptions = [
  { value: 'Ethiopia', label: 'Ethiopia' },
  { value: 'Kenya', label: 'Kenya' },
  { value: 'Djibouti', label: 'Djibouti' },
  { value: 'United States', label: 'United States' },
  { value: 'United Kingdom', label: 'United Kingdom' }
];

const getRegionsForRow = (row: PartyAddressRow) => {
  if (!row.country || row.country === 'Ethiopia') {
    return ethiopianRegions;
  }
  if (row.country === 'Kenya') {
    return ['Nairobi County', 'Mombasa County', 'Kisumu County', 'Nakuru County', 'Kiambu County'];
  }
  if (row.country === 'Djibouti') {
    return ['Djibouti City', 'Ali Sabieh', 'Dikhil', 'Tadjourah', 'Obock', 'Arta'];
  }
  if (row.country === 'United States') {
    return ['California', 'New York', 'Texas', 'Washington', 'Virginia', 'Maryland'];
  }
  if (row.country === 'United Kingdom') {
    return ['Greater London', 'West Midlands', 'Greater Manchester', 'Scotland'];
  }
  return [];
};

const getZonesForRow = (row: PartyAddressRow) => {
  if (!row.region) return [];
  return subcitiesByRegion[row.region] || [
    'Central Zone', 'North Zone', 'South Zone', 'East Zone', 'West Zone', 'Special Zone'
  ];
};

const getWoredasForRow = (row: PartyAddressRow) => {
  if (!row.subcity_zone) return [];
  if (woredasBySubcity[row.subcity_zone]) {
    return woredasBySubcity[row.subcity_zone];
  }
  return [
    'Woreda 01', 'Woreda 02', 'Woreda 03', 'Woreda 04', 'Woreda 05',
    'Woreda 06', 'Woreda 07', 'Woreda 08', 'Woreda 09', 'Woreda 10'
  ];
};

const getKebelesForRow = (_row: PartyAddressRow) => {
  return [
    'Kebele 01', 'Kebele 02', 'Kebele 03', 'Kebele 04', 'Kebele 05',
    'Kebele 06', 'Kebele 07', 'Kebele 08', 'Kebele 09', 'Kebele 10',
    'Kebele 11', 'Kebele 12', 'Kebele 13', 'Kebele 14', 'Kebele 15'
  ];
};

const onRowCountryChange = (row: PartyAddressRow) => {
  row.region = '';
  row.subcity_zone = '';
  row.woreda = '';
  row.kebele = '';
  syncAdminUnitForRow(row);
};

const onRowRegionChange = (row: PartyAddressRow) => {
  row.subcity_zone = '';
  row.woreda = '';
  row.kebele = '';
  syncAdminUnitForRow(row);
};

const onRowZoneChange = (row: PartyAddressRow) => {
  row.woreda = '';
  row.kebele = '';
  syncAdminUnitForRow(row);
};

const onRowWoredaChange = (row: PartyAddressRow) => {
  row.kebele = '';
  syncAdminUnitForRow(row);
};

const onRowKebeleChange = (row: PartyAddressRow) => {
  syncAdminUnitForRow(row);
};

const syncAdminUnitForRow = (row: PartyAddressRow) => {
  const parts: string[] = [];
  if (row.region) parts.push(row.region);
  if (row.subcity_zone) parts.push(row.subcity_zone);
  if (row.woreda) parts.push(row.woreda);
  if (row.kebele) parts.push(row.kebele);
  row.admin_unit = parts.join(' > ');
};

// â”€â”€â”€ Exact Geographic Location Catalog & Reactive Hierarchy â”€â”€â”€
const ethiopianRegions = [
  'Addis Ababa',
  'Dire Dawa',
  'Oromia',
  'Amhara',
  'Sidama',
  'Tigray',
  'Central Ethiopia',
  'South Ethiopia',
  'South West Ethiopia',
  'Somali',
  'Afar',
  'Benishangul-Gumuz',
  'Gambela',
  'Harari'
];

const subcitiesByRegion: Record<string, string[]> = {
  'Addis Ababa': [
    'Bole Sub-City',
    'Kirkos Sub-City',
    'Yeka Sub-City',
    'Arada Sub-City',
    'Lideta Sub-City',
    'Gulele Sub-City',
    'Nifas Silk-Lafto Sub-City',
    'Kolfe Keranio Sub-City',
    'Akaki Kality Sub-City',
    'Lemi Kura Sub-City',
    'Addis Ketema Sub-City'
  ],
  'Dire Dawa': [
    'Dire Dawa City',
    'Gurgura'
  ],
  'Oromia': [
    'Sheger City',
    'East Shewa Zone (Adama)',
    'Finfine Special Zone',
    'West Shewa Zone (Ambo)',
    'Jimma Zone',
    'Arsi Zone (Asella)',
    'West Arsi Zone (Shashamane)',
    'North Shewa Zone'
  ],
  'Amhara': [
    'Bahir Dar Special Zone',
    'North Shewa Zone (Debre Berhan)',
    'South Gondar Zone (Debre Tabor)',
    'North Gondar Zone (Gondar City)',
    'West Gojjam Zone',
    'East Gojjam Zone',
    'South Wollo Zone (Dessie)'
  ],
  'Sidama': [
    'Hawassa City Administration',
    'Aleta Wondo',
    'Dale',
    'Yirgalem'
  ],
  'Tigray': [
    'Mekelle Special Zone',
    'Central Tigray',
    'Eastern Tigray'
  ],
  'Central Ethiopia': [
    'Gurage Zone',
    'Silte Zone',
    'Hadiya Zone'
  ],
  'South Ethiopia': [
    'Wolayita Zone (Sodo)',
    'Gamo Zone (Arba Minch)',
    'Gofa Zone'
  ],
  'Somali': [
    'Fafan Zone (Jigjiga)',
    'Siti Zone'
  ],
  'Harari': [
    'Harar City'
  ]
};

const woredasBySubcity: Record<string, string[]> = {
  'Bole Sub-City': ['Woreda 01', 'Woreda 02', 'Woreda 03', 'Woreda 04', 'Woreda 05', 'Woreda 06', 'Woreda 07', 'Woreda 08', 'Woreda 09', 'Woreda 10', 'Woreda 11', 'Woreda 12', 'Woreda 13', 'Woreda 14'],
  'Kirkos Sub-City': ['Woreda 01', 'Woreda 02', 'Woreda 03', 'Woreda 04', 'Woreda 05', 'Woreda 06', 'Woreda 07', 'Woreda 08', 'Woreda 09', 'Woreda 10', 'Woreda 11'],
  'Yeka Sub-City': ['Woreda 01', 'Woreda 02', 'Woreda 03', 'Woreda 04', 'Woreda 05', 'Woreda 06', 'Woreda 07', 'Woreda 08', 'Woreda 09', 'Woreda 10', 'Woreda 11', 'Woreda 12', 'Woreda 13'],
  'Arada Sub-City': ['Woreda 01', 'Woreda 02', 'Woreda 03', 'Woreda 04', 'Woreda 05', 'Woreda 06', 'Woreda 07', 'Woreda 08', 'Woreda 09', 'Woreda 10'],
  'Lideta Sub-City': ['Woreda 01', 'Woreda 02', 'Woreda 03', 'Woreda 04', 'Woreda 05', 'Woreda 06', 'Woreda 07', 'Woreda 08', 'Woreda 09', 'Woreda 10'],
  'Gulele Sub-City': ['Woreda 01', 'Woreda 02', 'Woreda 03', 'Woreda 04', 'Woreda 05', 'Woreda 06', 'Woreda 07', 'Woreda 08', 'Woreda 09', 'Woreda 10'],
  'Nifas Silk-Lafto Sub-City': ['Woreda 01', 'Woreda 02', 'Woreda 03', 'Woreda 04', 'Woreda 05', 'Woreda 06', 'Woreda 07', 'Woreda 08', 'Woreda 09', 'Woreda 10', 'Woreda 11', 'Woreda 12', 'Woreda 13', 'Woreda 14', 'Woreda 15'],
  'Kolfe Keranio Sub-City': ['Woreda 01', 'Woreda 02', 'Woreda 03', 'Woreda 04', 'Woreda 05', 'Woreda 06', 'Woreda 07', 'Woreda 08', 'Woreda 09', 'Woreda 10', 'Woreda 11', 'Woreda 12', 'Woreda 13', 'Woreda 14', 'Woreda 15'],
  'Akaki Kality Sub-City': ['Woreda 01', 'Woreda 02', 'Woreda 03', 'Woreda 04', 'Woreda 05', 'Woreda 06', 'Woreda 07', 'Woreda 08', 'Woreda 09', 'Woreda 10', 'Woreda 11', 'Woreda 12', 'Woreda 13'],
  'Lemi Kura Sub-City': ['Woreda 01', 'Woreda 02', 'Woreda 03', 'Woreda 04', 'Woreda 05', 'Woreda 06', 'Woreda 07', 'Woreda 08', 'Woreda 09', 'Woreda 10'],
  'Addis Ketema Sub-City': ['Woreda 01', 'Woreda 02', 'Woreda 03', 'Woreda 04', 'Woreda 05', 'Woreda 06', 'Woreda 07', 'Woreda 08', 'Woreda 09', 'Woreda 10']
};

const isCustomSubcity = ref(false);
const customSubcityText = ref('');
const isCustomWoreda = ref(false);
const customWoredaText = ref('');

const currentRegionOptions = computed(() => {
  if (!activeRowData.value) return ethiopianRegions;
  const c = activeRowData.value.country;
  if (!c || c === 'Ethiopia') return ethiopianRegions;
  if (c === 'Kenya') return ['Nairobi County', 'Mombasa County', 'Kisumu County', 'Nakuru County', 'Kiambu County'];
  if (c === 'Djibouti') return ['Djibouti City', 'Ali Sabieh', 'Dikhil', 'Tadjourah', 'Obock', 'Arta'];
  if (c === 'United States') return ['California', 'New York', 'Texas', 'Washington', 'Virginia', 'Maryland'];
  if (c === 'United Kingdom') return ['Greater London', 'West Midlands', 'Greater Manchester', 'Scotland'];
  return [];
});

const currentSubcityOptions = computed(() => {
  if (!activeRowData.value || !activeRowData.value.region) return [];
  return subcitiesByRegion[activeRowData.value.region] || [];
});

const currentWoredaOptions = computed(() => {
  if (!activeRowData.value || !activeRowData.value.subcity_zone) return [];
  return woredasBySubcity[activeRowData.value.subcity_zone] || [];
});

const onCountryChange = () => {
  if (!activeRowData.value) return;
  activeRowData.value.region = '';
  activeRowData.value.subcity_zone = '';
  activeRowData.value.woreda = '';
  isCustomSubcity.value = false;
  customSubcityText.value = '';
  isCustomWoreda.value = false;
  customWoredaText.value = '';
  updateAdminUnitSummary();
};

const onRegionChange = () => {
  if (!activeRowData.value) return;
  activeRowData.value.subcity_zone = '';
  activeRowData.value.woreda = '';
  isCustomSubcity.value = false;
  customSubcityText.value = '';
  isCustomWoreda.value = false;
  customWoredaText.value = '';
  updateAdminUnitSummary();
};

const onSubcityChange = () => {
  if (!activeRowData.value) return;
  if (activeRowData.value.subcity_zone === '__custom__') {
    isCustomSubcity.value = true;
    activeRowData.value.subcity_zone = customSubcityText.value || '';
  } else {
    isCustomSubcity.value = false;
    customSubcityText.value = '';
  }
  activeRowData.value.woreda = '';
  isCustomWoreda.value = false;
  customWoredaText.value = '';
  updateAdminUnitSummary();
};

const onCustomSubcityInput = () => {
  if (!activeRowData.value) return;
  activeRowData.value.subcity_zone = customSubcityText.value;
  updateAdminUnitSummary();
};

const onWoredaChange = () => {
  if (!activeRowData.value) return;
  if (activeRowData.value.woreda === '__custom__') {
    isCustomWoreda.value = true;
    activeRowData.value.woreda = customWoredaText.value || '';
  } else {
    isCustomWoreda.value = false;
    customWoredaText.value = '';
  }
  updateAdminUnitSummary();
};

const onCustomWoredaInput = () => {
  if (!activeRowData.value) return;
  activeRowData.value.woreda = customWoredaText.value;
  updateAdminUnitSummary();
};

const updateAdminUnitSummary = () => {
  if (!activeRowData.value) return;
  const parts: string[] = [];
  if (activeRowData.value.region) parts.push(activeRowData.value.region);
  if (activeRowData.value.subcity_zone && activeRowData.value.subcity_zone !== '__custom__') {
    parts.push(activeRowData.value.subcity_zone);
  }
  if (activeRowData.value.woreda && activeRowData.value.woreda !== '__custom__') {
    parts.push(activeRowData.value.woreda);
  }
  activeRowData.value.admin_unit = parts.length > 0 ? parts.join(' > ') : '';
};

const syncRowFromAdminUnitString = (row: PartyAddressRow) => {
  if (!row.admin_unit) return;
  const parts = row.admin_unit.split('>').map(s => s.trim()).filter(Boolean);
  if (parts.length >= 1 && ethiopianRegions.includes(parts[0])) {
    row.region = parts[0];
    row.country = 'Ethiopia';
  }
  if (parts.length >= 2) {
    row.subcity_zone = parts[1];
  }
  if (parts.length >= 3) {
    row.woreda = parts[2];
  }
};

const setPrimaryAddress = (selectedIdx: number) => {
  const targetType = addressesList.value[selectedIdx].address_type;
  addressesList.value.forEach((addr, idx) => {
    if (addr.address_type === targetType) {
      addr.is_primary = (idx === selectedIdx);
    }
  });
};

const setPrimaryAccount = (selectedIdx: number) => {
  bankAccountsList.value.forEach((acc, idx) => {
    acc.is_primary = (idx === selectedIdx);
  });
};

// â”€â”€â”€ Modal State & Operations â”€â”€â”€
const showRowModal = ref(false);
const activeModalType = ref<ChildTableType>('academicQualifications');
const activeRowData = ref<any>(null);
const activeRowIndex = ref<number>(0);

const modalSectionTitles: Record<ChildTableType, string> = {
  addressesList: 'Address & Physical Domicile',
  academicQualifications: 'Academic Qualification',
  professionalCertifications: 'Certification & License',
  priorWorkExperiences: 'Work Experience',
  technicalSkills: 'Technical Skill',
  spokenLanguages: 'Spoken Language',
  regulatoryClearances: 'Statutory Clearance & Compliance',
  emergencyContactsList: 'Emergency Contact',
  dependentsList: 'Dependent & Insurance Beneficiary',
  statutoryExemptionsList: 'Tax & Pension Exemption',
  bankAccountsList: 'Bank Account',
  salaryComponentsList: 'Allowance & Benefit'
};

const getListByType = (type: ChildTableType): any[] => {
  switch (type) {
    case 'addressesList': return addressesList.value;
    case 'academicQualifications': return academicQualifications.value;
    case 'professionalCertifications': return professionalCertifications.value;
    case 'priorWorkExperiences': return priorWorkExperiences.value;
    case 'technicalSkills': return technicalSkills.value;
    case 'spokenLanguages': return spokenLanguages.value;
    case 'regulatoryClearances': return regulatoryClearances.value;
    case 'emergencyContactsList': return emergencyContactsList.value;
    case 'dependentsList': return dependentsList.value;
    case 'statutoryExemptionsList': return statutoryExemptionsList.value;
    case 'bankAccountsList': return bankAccountsList.value;
    case 'salaryComponentsList': return salaryComponentsList.value;
  }
};

const openRowModal = (type: ChildTableType, row: any, idx: number) => {
  activeModalType.value = type;
  activeRowData.value = row;
  activeRowIndex.value = idx;
  if (type === 'addressesList' && row) {
    const availableSubcities = subcitiesByRegion[row.region] || [];
    if (row.subcity_zone && !availableSubcities.includes(row.subcity_zone)) {
      isCustomSubcity.value = true;
      customSubcityText.value = row.subcity_zone;
    } else {
      isCustomSubcity.value = false;
      customSubcityText.value = '';
    }

    const availableWoredas = woredasBySubcity[row.subcity_zone] || [];
    if (row.woreda && !availableWoredas.includes(row.woreda)) {
      isCustomWoreda.value = true;
      customWoredaText.value = row.woreda;
    } else {
      isCustomWoreda.value = false;
      customWoredaText.value = '';
    }
  }
  showRowModal.value = true;
};

const closeRowModal = () => {
  showRowModal.value = false;
  activeRowData.value = null;
};

const modalTitle = computed(() => {
  const sectionTitle = modalSectionTitles[activeModalType.value] || 'Row Item';
  return `${sectionTitle} (Row ${activeRowIndex.value + 1})`;
});

const isFirstRow = computed(() => activeRowIndex.value <= 0);
const isLastRow = computed(() => {
  const list = getListByType(activeModalType.value);
  return !list || activeRowIndex.value >= list.length - 1;
});

const deleteModalRow = () => {
  const list = getListByType(activeModalType.value);
  if (!list || activeRowIndex.value < 0 || activeRowIndex.value >= list.length) return;
  list.splice(activeRowIndex.value, 1);
  if (list.length === 0) {
    closeRowModal();
  } else {
    if (activeRowIndex.value >= list.length) {
      activeRowIndex.value = list.length - 1;
    }
    activeRowData.value = list[activeRowIndex.value];
  }
};

const moveRowDown = () => {
  const list = getListByType(activeModalType.value);
  if (!list || activeRowIndex.value >= list.length - 1) return;
  const curr = list[activeRowIndex.value];
  const next = list[activeRowIndex.value + 1];
  list[activeRowIndex.value] = next;
  list[activeRowIndex.value + 1] = curr;
  activeRowIndex.value++;
  activeRowData.value = list[activeRowIndex.value];
};

const moveRowUp = () => {
  const list = getListByType(activeModalType.value);
  if (!list || activeRowIndex.value <= 0) return;
  const curr = list[activeRowIndex.value];
  const prev = list[activeRowIndex.value - 1];
  list[activeRowIndex.value] = prev;
  list[activeRowIndex.value - 1] = curr;
  activeRowIndex.value--;
  activeRowData.value = list[activeRowIndex.value];
};

const duplicateModalRow = () => {
  const list = getListByType(activeModalType.value);
  if (!list || !activeRowData.value) return;
  const clone = JSON.parse(JSON.stringify(activeRowData.value));
  clone.id = Date.now() + Math.floor(Math.random() * 1000);
  clone.selected = false;
  list.splice(activeRowIndex.value + 1, 0, clone);
  activeRowIndex.value++;
  activeRowData.value = list[activeRowIndex.value];
};

const insertRowAbove = () => {
  const list = getListByType(activeModalType.value);
  if (!list) return;
  const newRow = createBlankRow(activeModalType.value);
  list.splice(activeRowIndex.value, 0, newRow);
  activeRowData.value = list[activeRowIndex.value];
};

const insertRowBelow = () => {
  const list = getListByType(activeModalType.value);
  if (!list) return;
  const newRow = createBlankRow(activeModalType.value);
  list.splice(activeRowIndex.value + 1, 0, newRow);
  activeRowIndex.value++;
  activeRowData.value = list[activeRowIndex.value];
};

// Select All Handlers
const toggleSelectAll = (list: Array<{ selected: boolean }>, e: Event) => {
  const isChecked = (e.target as HTMLInputElement).checked;
  list.forEach(item => item.selected = isChecked);
};

// â”€â”€â”€ Dynamic Floating Action Bar Engine (Matching Images 1 & 2) â”€â”€â”€
const activeSelectedTable = computed<ChildTableType | null>(() => {
  if (salaryComponentsList.value.some(r => r.selected)) return 'salaryComponentsList';
  if (bankAccountsList.value.some(r => r.selected)) return 'bankAccountsList';
  if (addressesList.value.some(r => r.selected)) return 'addressesList';
  if (statutoryExemptionsList.value.some(r => r.selected)) return 'statutoryExemptionsList';
  if (academicQualifications.value.some(r => r.selected)) return 'academicQualifications';
  if (professionalCertifications.value.some(r => r.selected)) return 'professionalCertifications';
  if (priorWorkExperiences.value.some(r => r.selected)) return 'priorWorkExperiences';
  if (technicalSkills.value.some(r => r.selected)) return 'technicalSkills';
  if (spokenLanguages.value.some(r => r.selected)) return 'spokenLanguages';
  if (regulatoryClearances.value.some(r => r.selected)) return 'regulatoryClearances';
  if (emergencyContactsList.value.some(r => r.selected)) return 'emergencyContactsList';
  if (dependentsList.value.some(r => r.selected)) return 'dependentsList';
  return null;
});

const currentSelectedList = computed<any[]>(() => {
  if (!activeSelectedTable.value) return [];
  return getListByType(activeSelectedTable.value) || [];
});

const floatingSelectedCount = computed(() => {
  return currentSelectedList.value.filter(r => r.selected).length;
});

const floatingTotalCount = computed(() => {
  return currentSelectedList.value.length;
});

const handleFloatingSelectAll = () => {
  currentSelectedList.value.forEach(r => r.selected = true);
};

const handleFloatingDuplicate = () => {
  const table = activeSelectedTable.value;
  if (!table) return;
  const list = getListByType(table);
  const selectedItems = list.filter(r => r.selected);
  selectedItems.forEach(item => {
    const cloned = JSON.parse(JSON.stringify(item));
    cloned.id = Date.now() + Math.floor(Math.random() * 1000);
    cloned.selected = false;
    list.push(cloned);
  });
  list.forEach(r => r.selected = false);
};

const handleFloatingDelete = () => {
  const table = activeSelectedTable.value;
  if (!table) return;
  const list = getListByType(table);
  const remaining = list.filter(r => !r.selected);
  list.length = 0;
  remaining.forEach(r => list.push(r));
};

const handleFloatingEdit = () => {
  // Row expansion is handled natively by each DynamicSubTable
};

const handleFloatingChangeStatus = (status: string) => {
  const list = currentSelectedList.value;
  list.filter(r => r.selected).forEach(r => {
    if ('verification_status' in r) (r as any).verification_status = status;
    if ('status' in r) (r as any).status = status;
    if ('state' in r) (r as any).state = status;
  });
  list.forEach(r => r.selected = false);
};

const handleFloatingClose = () => {
  currentSelectedList.value.forEach(r => r.selected = false);
};

// Payment Providers Catalog
const paymentProviders = [
  'JPMorgan Chase / Commercial Banking',
  'Citibank / Treasury & Trade Solutions',
  'HSBC Global Liquidity',
  'Standard Chartered Bank',
  'Barclays Corporate Banking',
  'Bank of America Merrill Lynch',
  'Direct ACH Clearing',
  'Commercial Bank of Ethiopia (CBE)',
  'Awash Bank',
  'Corporate Wire Transfer',
  'Enterprise Digital Wallet'
];

const degreeLevelOptions = [
  'Primary School',
  'Secondary School',
  'TVET / Level IV Certificate',
  'Diploma',
  "Bachelor's Degree",
  "Master's Degree",
  'Doctorate (PhD)'
];

// â”€â”€â”€ Dynamic Sub-Tables Column Definitions (Figma 6095:96580 & 3345:71204) â”€â”€â”€
const salaryComponentsColumns: DynamicTableColumn[] = [
  { 
    key: 'component_name', 
    label: 'Allowance / Component', 
    type: 'select', 
    minWidth: '240px',
    options: [
      'Transport Allowance',
      'Housing Allowance',
      'Representation Allowance',
      'Hardship Allowance',
      'Fuel & Mileage Allowance',
      'Mobile & Communication',
      'Food & Subsistence',
      'Other Special Allowance'
    ] 
  },
  { 
    key: 'calc_type', 
    label: 'Calculation Type', 
    type: 'select', 
    minWidth: '180px',
    options: [
      { label: 'Fixed Amount (ETB)', value: 'Fixed Amount' },
      { label: '% of Basic Salary', value: 'Percentage of Basic' }
    ] 
  },
  { key: 'amount', label: 'Amount / Value', type: 'number', minWidth: '160px' }
];

const bankAccountsColumns: DynamicTableColumn[] = [
  { key: 'payment_provider', label: 'Payment Provider', type: 'select', minWidth: '180px', options: paymentProviders },
  { key: 'account_number', label: 'Account Number / Wallet ID', type: 'text', minWidth: '160px' },
  { key: 'account_holder_name', label: 'Account Holder Name', type: 'text', minWidth: '160px' },
  { key: 'branch_name', label: 'Branch Name', type: 'text', minWidth: '140px' },
  { key: 'split_percent', label: 'Split Share (%)', type: 'number', width: '110px' },
  { key: 'is_primary', label: 'Primary', type: 'checkbox', width: '100px', align: 'center' }
];

const fieldOfStudyOptions = [
  'Accounting & Finance',
  'Human Resource Management',
  'Business Administration',
  'Computer Science & Software Eng.',
  'Supply Chain & Logistics Management',
  'Economics & Development Studies',
  'Marketing & Sales Management',
  'Civil / Mechanical Engineering',
  'Law & Public Policy',
  'Information Systems & Networking',
  'Other / General Studies'
];

const institutionOptions = [
  'Addis Ababa University (AAU)',
  'Bahir Dar University (BDU)',
  'Hawassa University',
  'Jimma University',
  'Mekelle University',
  'Admas University',
  'Unity University',
  "St. Mary's University",
  'Rift Valley University',
  'Entoto TVET College',
  'General Wingate TVET College',
  'Foreign / International University'
];

const certificationOptions = [
  'ACCA (Association of Chartered Certified Accountants)',
  'CPA (Certified Public Accountant)',
  'PMP (Project Management Professional)',
  'CIA (Certified Internal Auditor)',
  'CFA (Chartered Financial Analyst)',
  'Cisco CCNA / CCNP',
  'AWS Certified Solutions Architect',
  'SHRM-CP / SHRM-SCP (HR Professional)',
  'Certified Supply Chain Professional (CSCP)',
  'Professional Food Handler Certification',
  'Certified Procurement Specialist',
  'Professional Engineering License',
  'Teaching License',
  'Driving License (Category B / Commercial)'
];

const certInstitutionOptions = [
  'ACCA Global',
  'AABE (Accounting and Auditing Board of Ethiopia)',
  'Project Management Institute (PMI)',
  'Institute of Internal Auditors (IIA)',
  'Cisco Systems',
  'Amazon Web Services (AWS)',
  'Ethiopian Management Institute (EMI)',
  'Federal Public Procurement Authority (FPPA)',
  'Addis Ababa Food and Drug Authority',
  'Transport Authority / Licensing Bureau'
];

const certificationStatusOptions = [
  'Valid / Cleared',
  'Pending Verification',
  'Statutorily Waived'
];

const languageCatalogOptions = [
  'Amharic',
  'Afaan Oromo',
  'Tigrinya',
  'Somali',
  'Sidama',
  'Wolaytta',
  'English',
  'Arabic',
  'French',
  'Mandarin Chinese',
  'German',
  'Italian'
];

const fluencyLevelOptions = ['Basic', 'Conversational', 'Fluent', 'Native'];
const competenceLevelOptions = ['None', 'Basic', 'Intermediate', 'Advanced', 'Native'];

const skillCatalogOptions = [
  'IFRS Reporting & Financial Accounting',
  'Peachtree / Sage 50 Accounting',
  'Point of Sale (POS) Operation',
  'Cash Management & Daily Reconciliation',
  'Cost Accounting & Budgeting',
  'Tax Compliance & Withholding',
  'Procurement Negotiation',
  'Supply Chain & Inventory Management',
  'Warehouse Management & Stock Auditing',
  'Forklift Operation & Material Handling',
  'Food Safety & Hygiene Compliance',
  'Food Handler Technique & Prep',
  'Barista & Beverage Crafting',
  'Customer Service & Front Desk Operations',
  'Data Entry & Documentation Integrity',
  'Labour Law & Employee Relations',
  'Payroll Processing & Statutory Remittance',
  'Talent Acquisition & Sourcing',
  'ERP System Administration & SQL',
  'Full-Stack Software Development',
  'Network Infrastructure & Security'
];

const academicQualificationsColumns: DynamicTableColumn[] = [
  { 
    key: 'degree_level', 
    label: 'Degree Level', 
    type: 'select', 
    minWidth: '170px',
    options: degreeLevelOptions 
  },
  { 
    key: 'field_of_study', 
    label: 'Field of Study', 
    type: 'select', 
    minWidth: '200px',
    searchable: true,
    options: fieldOfStudyOptions
  },
  { 
    key: 'awarding_institute', 
    label: 'Awarding Institute', 
    type: 'select', 
    minWidth: '200px',
    searchable: true,
    options: institutionOptions
  },
  { key: 'start_date', label: 'Start Date', type: 'date', minWidth: '130px' },
  { key: 'graduation_date', label: 'Graduation Date', type: 'date', minWidth: '130px' },
  { key: 'gpa', label: 'GPA', type: 'text', minWidth: '100px' }
];

const professionalCertificationsColumns: DynamicTableColumn[] = [
  { 
    key: 'certification', 
    label: 'Certification / License', 
    type: 'select', 
    minWidth: '220px',
    searchable: true,
    options: certificationOptions
  },
  { 
    key: 'issuing_institution', 
    label: 'Issuing Institution', 
    type: 'select', 
    minWidth: '200px',
    searchable: true,
    options: certInstitutionOptions
  },
  { key: 'certificate_number', label: 'Certificate / License No.', type: 'text', minWidth: '160px' },
  { key: 'issued_date', label: 'Issued Date', type: 'date', minWidth: '130px' },
  { key: 'expiry_date', label: 'Expiry Date', type: 'date', minWidth: '130px' },
  { 
    key: 'verification_status', 
    label: 'Verification Status', 
    type: 'select', 
    minWidth: '160px',
    options: certificationStatusOptions
  }
];

const priorWorkExperiencesColumns: DynamicTableColumn[] = [
  { key: 'previous_employer', label: 'Previous Employer', type: 'text', minWidth: '180px' },
  { key: 'job_title', label: 'Job Title', type: 'text', minWidth: '160px' },
  { 
    key: 'employment_type', 
    label: 'Employment Type', 
    type: 'select', 
    minWidth: '150px',
    options: [
      'Permanent', 'Contract', 'Temporary', 'Probation', 'Part-time', 'Internship', 'Consultancy'
    ] 
  },
  { key: 'start_date', label: 'Start Date', type: 'date', minWidth: '130px' },
  { key: 'end_date', label: 'End Date', type: 'date', minWidth: '130px' },
  { key: 'is_relevant', label: 'Role Relevant', type: 'checkbox', width: '130px', align: 'center' }
];

const technicalSkillsColumns: DynamicTableColumn[] = [
  { 
    key: 'skill', 
    label: 'Skill / Competency', 
    type: 'select', 
    minWidth: '220px',
    searchable: true,
    options: skillCatalogOptions 
  },
  { 
    key: 'proficiency', 
    label: 'Proficiency', 
    type: 'select', 
    minWidth: '150px',
    options: ['Beginner', 'Intermediate', 'Advanced', 'Expert'] 
  },
  { key: 'years_of_experience', label: 'Years of Exp.', type: 'number', width: '120px' }
];

const spokenLanguagesColumns: DynamicTableColumn[] = [
  { 
    key: 'language', 
    label: 'Language', 
    type: 'select', 
    minWidth: '160px',
    options: languageCatalogOptions 
  },
  { 
    key: 'fluency_level', 
    label: 'Fluency Level', 
    type: 'select', 
    minWidth: '140px',
    options: fluencyLevelOptions 
  },
  { 
    key: 'speaking_level', 
    label: 'Speaking', 
    type: 'select', 
    minWidth: '130px',
    options: competenceLevelOptions 
  },
  { 
    key: 'reading_level', 
    label: 'Reading', 
    type: 'select', 
    minWidth: '130px',
    options: competenceLevelOptions 
  },
  { 
    key: 'writing_level', 
    label: 'Writing', 
    type: 'select', 
    minWidth: '130px',
    options: competenceLevelOptions 
  },
  { 
    key: 'is_native', 
    label: 'Mother Tongue', 
    type: 'checkbox', 
    width: '130px', 
    align: 'center' 
  }
];

const statutoryExemptionsColumns: DynamicTableColumn[] = [
  { 
    key: 'rule_type', 
    label: 'Exemption Rule', 
    type: 'select', 
    minWidth: '220px',
    options: [
      { label: 'Pension (Employee Contribution)', value: 'pension_employee' },
      { label: 'Pension (Employer Contribution)', value: 'pension_employer' },
      { label: 'Employment Income Tax', value: 'income_tax' },
      { label: 'Overtime Rate', value: 'overtime_rate' },
      { label: 'Weekly Working Hours Limit', value: 'working_hours_weekly' },
      { label: 'Severance Pay', value: 'severance' },
      { label: 'Notice Period', value: 'notice_period' },
      { label: 'Annual Leave Minimum', value: 'annual_leave_minimum' },
      { label: 'Probation Maximum', value: 'probation_maximum' }
    ] 
  },
  { key: 'reason', label: 'Statutory Reason / Reference', type: 'text', minWidth: '240px' }
];

const regulatoryClearancesColumns: DynamicTableColumn[] = [
  { 
    key: 'clearance_type', 
    label: 'Compliance Item', 
    type: 'select', 
    minWidth: '220px',
    options: [
      { label: 'Fayda National ID Verification', value: 'fayda_verification' },
      { label: 'Pension Registration Confirmation', value: 'pension_registration' },
      { label: 'Work Permit / Visa', value: 'work_permit' },
      { label: 'Pre-Employment Medical Check', value: 'medical_check' },
      { label: 'Police Background Clearance', value: 'police_clearance' },
      { label: 'Professional / Board License', value: 'professional_license' },
      { label: 'Tax Registration / TIN Verification', value: 'tax_registration' }
    ] 
  },
  { key: 'ref_number', label: 'Reference / Permit No.', type: 'text', minWidth: '180px' },
  { key: 'expiry_date', label: 'Expiry Date', type: 'date', minWidth: '140px' },
  { 
    key: 'verification_status', 
    label: 'Compliance Status', 
    type: 'select', 
    minWidth: '160px',
    options: ['Valid / Cleared', 'Pending Verification', 'Statutorily Waived'] 
  }
];

const emergencyContactsColumns: DynamicTableColumn[] = [
  { key: 'full_name', label: 'Full Name', type: 'text', minWidth: '200px' },
  { 
    key: 'relationship', 
    label: 'Relationship', 
    type: 'select', 
    minWidth: '150px',
    options: ['Spouse', 'Parent', 'Child', 'Sibling', 'Relative', 'Colleague', 'Friend'] 
  },
  { key: 'phone', label: 'Phone Number', type: 'text', minWidth: '160px' },
  { 
    key: 'priority', 
    label: 'Priority', 
    type: 'select', 
    minWidth: '140px',
    options: [
      { label: '1 - Primary', value: 1 },
      { label: '2 - Secondary', value: 2 }
    ] 
  }
];

const dependentsColumns: DynamicTableColumn[] = [
  { key: 'dependent_name', label: 'Dependent Full Name', type: 'text', minWidth: '200px' },
  { 
    key: 'relationship', 
    label: 'Relationship', 
    type: 'select', 
    minWidth: '150px',
    options: ['Spouse', 'Child', 'Parent', 'Sibling', 'Other'] 
  },
  { key: 'birth_date', label: 'Date of Birth', type: 'date', minWidth: '140px' },
  { key: 'is_beneficiary', label: 'Beneficiary', type: 'checkbox', width: '110px', align: 'center' }
];

// Computed Gross Monthly Package
const grossStartingPackage = computed(() => {
  const base = Number(form.value.basic_amount) || 0;
  const allowancesTotal = salaryComponentsList.value.reduce((sum, item) => {
    if (item.calc_type === 'Percentage of Basic') {
      return sum + (base * (Number(item.amount) || 0) / 100);
    }
    return sum + (Number(item.amount) || 0);
  }, 0);
  const total = base + allowancesTotal;
  return total > 0 ? total : null;
});

// Auto-align Job Grade when Job Position is selected (Schema: JobPosition.job_grade_id)
const positionGradeMap: Record<string, string> = {
  'Junior Auditor': 'Grade C1',
  'Financial Accountant': 'Grade B2',
  'Chief Accountant': 'Grade B1',
  'Treasury Officer': 'Grade B2',
  'HR Officer': 'Grade C2',
  'Senior HR Specialist': 'Grade B1',
  'Procurement Officer': 'Grade C2',
  'Supply Chain Analyst': 'Grade B2',
  'Operations Supervisor': 'Grade B1',
  'Senior Cashier': 'Grade C1',
  'Software Engineer': 'Grade B1'
};

watch(() => form.value.job_title, (val) => {
  if (val && positionGradeMap[val]) {
    form.value.job_grade = positionGradeMap[val];
    const data = gradeScaleTable[form.value.job_grade];
    if (data && data.steps.length > 0) {
      form.value.job_grade_step = `Step 1 (Entry - ${data.steps[0].toLocaleString()} ETB)`;
      form.value.basic_amount = data.steps[0];
    }
  }
});

// Dynamic Grade Scale & Benchmark Engine (Schema JobGrade & JobGradeStep)
const gradeScaleTable: Record<string, { floor: number; ceiling: number; steps: number[] }> = {
  'Grade C1': { floor: 5000, ceiling: 9000, steps: [6500, 7150, 7850, 8500, 9000] },
  'Grade C2': { floor: 8000, ceiling: 13000, steps: [9500, 10500, 11500, 12200, 13000] },
  'Grade B2': { floor: 11000, ceiling: 18000, steps: [12000, 13500, 15000, 16500, 18000] },
  'Grade B1': { floor: 17000, ceiling: 27000, steps: [19000, 21000, 23000, 25000, 27000] },
  'Grade A3': { floor: 26000, ceiling: 40000, steps: [29000, 32000, 35000, 38000, 40000] },
  'Grade A2': { floor: 35000, ceiling: 55000, steps: [39000, 43000, 47000, 51000, 55000] },
  'Grade A1': { floor: 50000, ceiling: 80000, steps: [55000, 61000, 67000, 73000, 80000] }
};

const availableGradeSteps = computed(() => {
  const g = form.value.job_grade || 'Grade B2';
  const data = gradeScaleTable[g];
  if (!data) return ['Step 1 (Entry)', 'Step 2', 'Step 3', 'Step 4', 'Step 5'];
  return data.steps.map((amount, idx) => {
    return idx === 0 
      ? `Step 1 (Entry - ${amount.toLocaleString()} ETB)` 
      : `Step ${idx + 1} (${amount.toLocaleString()} ETB)`;
  });
});

const activeGradeScale = computed(() => {
  const g = form.value.job_grade || 'Grade B2';
  const data = gradeScaleTable[g] || gradeScaleTable['Grade B2'];
  let stepIndex = 0;
  if (form.value.job_grade_step) {
    const match = form.value.job_grade_step.match(/\d+/);
    if (match) {
      stepIndex = Math.max(0, Math.min(data.steps.length - 1, parseInt(match[0], 10) - 1));
    }
  }
  const stepAmount = data.steps[stepIndex] || data.steps[0];
  return {
    grade: g,
    floor: data.floor,
    ceiling: data.ceiling,
    stepAmount
  };
});

// Update basic salary when step is picked
watch(() => form.value.job_grade_step, (stepVal) => {
  if (!stepVal) return;
  const match = stepVal.match(/Step\s*(\d+)/i);
  if (match) {
    const stepNum = parseInt(match[1], 10);
    const g = form.value.job_grade || 'Grade B2';
    const data = gradeScaleTable[g];
    if (data && data.steps[stepNum - 1] !== undefined) {
      form.value.basic_amount = data.steps[stepNum - 1];
    }
  }
});

// Salary Structure Templates (Schema Section 8: SalaryStructure & SalaryStructureLine)
const salaryStructures: Record<string, { basic: number; transport: number; housing: number }> = {
  'Standard Professional Package': { basic: 14500, transport: 2200, housing: 3000 },
  'Executive & Management Package': { basic: 32000, transport: 5000, housing: 8000 },
  'Plant & Factory Staff Package': { basic: 7500, transport: 1200, housing: 1500 },
  'Sales & Field Package': { basic: 11000, transport: 3500, housing: 2000 }
};

watch(() => form.value.salary_structure, (val) => {
  if (val && salaryStructures[val]) {
    const template = salaryStructures[val];
    form.value.basic_amount = template.basic;
    salaryComponentsList.value = [
      {
        id: Date.now() + 1,
        selected: false,
        component_name: 'Transport Allowance',
        calc_type: 'Fixed Amount',
        amount: template.transport,
        effective_from: '',
        effective_to: ''
      },
      {
        id: Date.now() + 2,
        selected: false,
        component_name: 'Housing Allowance',
        calc_type: 'Fixed Amount',
        amount: template.housing,
        effective_from: '',
        effective_to: ''
      }
    ];
  }
});

// Auto-sync salary effective date to hire date
watch(() => form.value.hire_date, (val) => {
  if (val && (!form.value.salary_effective_date || form.value.salary_effective_date === '')) {
    form.value.salary_effective_date = val;
  }
});

// Payday calculation helper based on PayrollGroup (payday on the 26th of month)
const nextPaydayInfo = computed(() => {
  const dateStr = form.value.salary_effective_date || form.value.hire_date;
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return null;

  const paydayDay = 26; // Standard payroll payday from PayrollGroup in schema
  const year = d.getFullYear();
  const month = d.getMonth();
  const day = d.getDate();

  let nextPayday = new Date(year, month, paydayDay);
  if (day > paydayDay) {
    nextPayday = new Date(year, month + 1, paydayDay);
  }

  const diffDays = Math.max(1, Math.round((nextPayday.getTime() - d.getTime()) / (1000 * 60 * 60 * 24)));
  const formatted = nextPayday.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

  return {
    dateFormatted: formatted,
    daysWorked: diffDays,
    isProrated: day !== 1
  };
});

// Auto compute Planned Probation End Date
watch([() => form.value.hire_date, () => form.value.probation_months], ([hDate, pMonths]) => {
  if (hDate && pMonths && Number(pMonths) > 0) {
    const d = new Date(hDate);
    if (!isNaN(d.getTime())) {
      d.setMonth(d.getMonth() + Number(pMonths));
      form.value.probation_end_date = d.toISOString().split('T')[0];
    }
  } else {
    form.value.probation_end_date = '';
  }
});

// â”€â”€â”€ Dynamic Position Guarantee Requirement (JobPosition.guarantee_required_amount) â”€â”€â”€
interface PositionGuaranteeInfo {
  required: boolean;
  amount: number;
  reason: string;
}

const positionGuaranteeMap: Record<string, PositionGuaranteeInfo> = {
  'Senior Cashier': { 
    required: true, 
    amount: 50000, 
    reason: 'Daily retail vault custody, cash till settlement, and high-volume disbursements under Company Risk Policy.' 
  },
  'Treasury Officer': { 
    required: true, 
    amount: 40000, 
    reason: 'Bank mandate execution, treasury transfers, and check clearing fiduciary responsibility.' 
  },
  'Operations Supervisor': { 
    required: true, 
    amount: 25000, 
    reason: 'Warehouse inventory access, plant asset security, and custody of finished goods.' 
  },
  'Procurement Officer': { 
    required: true, 
    amount: 20000, 
    reason: 'Supplier purchase commitments and direct cash procurement advances.' 
  },
  'Junior Auditor': { 
    required: true, 
    amount: 10000, 
    reason: 'Fiduciary audit sampling and petty cash spot-audit handling.' 
  }
};

const currentPositionGuarantee = computed<PositionGuaranteeInfo | null>(() => {
  if (!form.value.job_title) return null;
  return positionGuaranteeMap[form.value.job_title] || { 
    required: false, 
    amount: 0, 
    reason: '' 
  };
});

const applyPositionGuarantee = () => {
  if (currentPositionGuarantee.value && currentPositionGuarantee.value.required) {
    sections.value.employeeGuarantor = true;
    form.value.has_guarantor = true;
    form.value.guaranteed_amount = currentPositionGuarantee.value.amount.toString();
    if (form.value.job_title === 'Senior Cashier' || form.value.job_title === 'Treasury Officer') {
      form.value.guarantee_purpose = 'Cash Handling Surety (Cashier / Treasury)';
    } else if (form.value.job_title === 'Operations Supervisor') {
      form.value.guarantee_purpose = 'Asset Custody (Storekeeper / Warehouse)';
    } else if (form.value.job_title === 'Procurement Officer') {
      form.value.guarantee_purpose = 'Staff Loan / Financial Collateral';
    } else {
      form.value.guarantee_purpose = 'General Employment Surety';
    }
  }
};

// â”€â”€â”€ Party Registry Data for Combobox Selectors (Lines 849, 851) â”€â”€â”€
const guarantorPartyOptions = ref<ComboboxOption[]>([
  {
    id: 941,
    title: 'Solomon Kebede',
    subtitle: 'Phone: +251 911 234567',
    raw: {
      phone: '+251 911 234567',
      tin: 'NID-ET-994821',
      national_id: 'NID-ET-994821',
      kebele_id: '04/129/AA',
      employer: 'Commercial Bank of Ethiopia',
      employer_party_id: 801
    }
  },
  {
    id: 942,
    title: 'Solomon Abera',
    subtitle: 'Phone: +251 918 274558',
    raw: {
      phone: '+251 918 274558',
      tin: 'NID-ET-883712',
      national_id: 'NID-ET-883712',
      kebele_id: '02/441/AA',
      employer: 'Ethio Telecom',
      employer_party_id: 802
    }
  },
  {
    id: 943,
    title: 'Solomon Chanyalew',
    subtitle: 'Phone: +251 956 296500',
    raw: {
      phone: '+251 956 296500',
      tin: 'NID-ET-772654',
      national_id: 'NID-ET-772654',
      kebele_id: '09/112/AA',
      employer: 'Awash Bank',
      employer_party_id: 803
    }
  },
  {
    id: 944,
    title: 'Almaz Tadesse',
    subtitle: 'Phone: +251 912 345678',
    raw: {
      phone: '+251 912 345678',
      tin: 'NID-ET-281947',
      national_id: 'NID-ET-281947',
      kebele_id: '01/220/AA',
      employer: 'Ethio Telecom',
      employer_party_id: 802
    }
  },
  {
    id: 945,
    title: 'Dawit Mengistu',
    subtitle: 'Phone: +251 913 456789',
    raw: {
      phone: '+251 913 456789',
      tin: 'NID-ET-192847',
      national_id: 'NID-ET-192847',
      kebele_id: '05/334/AA',
      employer: 'Awash Bank',
      employer_party_id: 803
    }
  },
  {
    id: 946,
    title: 'Bethlehem Haile',
    subtitle: 'Phone: +251 914 567890',
    raw: {
      phone: '+251 914 567890',
      tin: 'NID-ET-661543',
      national_id: 'NID-ET-661543',
      kebele_id: '08/551/AA',
      employer: 'Ethiopian Airlines Group',
      employer_party_id: 804
    }
  },
  {
    id: 947,
    title: 'Yonas Bekele',
    subtitle: 'Phone: +251 915 678901',
    raw: {
      phone: '+251 915 678901',
      tin: 'NID-ET-550432',
      national_id: 'NID-ET-550432',
      fayda_id: 'ET-FAY-82910',
      employer: 'Ministry of Health (Ethiopia)',
      employer_party_id: 805
    }
  }
]);

const employerOrganizationOptions = ref<ComboboxOption[]>([
  {
    id: 801,
    title: 'Commercial Bank of Ethiopia',
    subtitle: 'Phone: +251 11 515 0200',
    raw: { phone: '+251 11 515 0200', sector: 'Banking' }
  },
  {
    id: 802,
    title: 'Ethio Telecom',
    subtitle: 'Phone: +251 11 550 0000',
    raw: { phone: '+251 11 550 0000', sector: 'Telecommunications' }
  },
  {
    id: 803,
    title: 'Awash Bank',
    subtitle: 'Phone: +251 11 557 0001',
    raw: { phone: '+251 11 557 0001', sector: 'Banking' }
  },
  {
    id: 804,
    title: 'Ethiopian Airlines Group',
    subtitle: 'Phone: +251 11 665 2222',
    raw: { phone: '+251 11 665 2222', sector: 'Aviation' }
  },
  {
    id: 805,
    title: 'Ministry of Health (Ethiopia)',
    subtitle: 'Phone: +251 11 551 7011',
    raw: { phone: '+251 11 551 7011', sector: 'Government' }
  },
  {
    id: 806,
    title: 'Dashen Bank',
    subtitle: 'Phone: +251 11 518 0300',
    raw: { phone: '+251 11 518 0300', sector: 'Banking' }
  },
  {
    id: 807,
    title: 'Dangote Industries Ethiopia',
    subtitle: 'Phone: +251 11 661 5000',
    raw: { phone: '+251 11 661 5000', sector: 'Manufacturing' }
  }
]);

const onGuarantorPartySelected = (opt: ComboboxOption) => {
  form.value.guarantor_name = opt.title;
  form.value.guarantor_party_id = typeof opt.id === 'number' ? opt.id : null;
  if (opt.raw) {
    if (opt.raw.phone) form.value.guarantor_phone = opt.raw.phone;
    if (opt.raw.tin) form.value.guarantor_id_number = opt.raw.tin;
    if (opt.raw.employer) {
      form.value.guarantor_employer = opt.raw.employer;
      if (opt.raw.employer_party_id) {
        form.value.guarantor_employer_party_id = opt.raw.employer_party_id;
      }
    }
  }
};

const onGuarantorEmployerSelected = (opt: ComboboxOption) => {
  form.value.guarantor_employer = opt.title;
  form.value.guarantor_employer_party_id = typeof opt.id === 'number' ? opt.id : null;
};

// When job title is set to a role requiring a guarantee, auto-expand the guarantor card
watch(() => form.value.job_title, (newTitle) => {
  const req = positionGuaranteeMap[newTitle];
  if (req && req.required) {
    sections.value.employeeGuarantor = true;
    form.value.has_guarantor = true;
  }
});

// Shift pattern & weekly hours reactive sync
watch(() => form.value.is_working_days_only, (is5Day) => {
  form.value.weekly_hours = is5Day ? '40' : '48';
});

watch(() => form.value.shift_pattern_id, (pattern) => {
  if (pattern === 'PAT-OFF-5D') {
    form.value.is_working_days_only = true;
    form.value.weekly_hours = '40';
  } else if (pattern === 'PAT-RETAIL-6D' || pattern === 'PAT-SHOP-6D') {
    form.value.is_working_days_only = false;
    form.value.weekly_hours = '48';
  }
});

// Calculate planned probation end date from hire date and probation months
watch([() => form.value.hire_date, () => form.value.probation_months], ([hDate, pMonths]) => {
  if (!hDate || !pMonths || Number(pMonths) <= 0) {
    if (Number(pMonths) === 0) form.value.probation_end_date = '';
    return;
  }
  const parts = hDate.split('/');
  if (parts.length === 3) {
    const m = parseInt(parts[0], 10);
    const d = parseInt(parts[1], 10);
    const y = parseInt(parts[2], 10);
    if (!isNaN(m) && !isNaN(d) && !isNaN(y)) {
      const dt = new Date(y, m - 1 + Number(pMonths), d);
      const resM = String(dt.getMonth() + 1).padStart(2, '0');
      const resD = String(dt.getDate()).padStart(2, '0');
      const resY = dt.getFullYear();
      form.value.probation_end_date = `${resM}/${resD}/${resY}`;
    }
  }
});

// Media Handlers
const triggerFileInput = () => fileInput.value?.click();
const triggerMedicalInput = () => medicalFileInput.value?.click();

const onFileSelected = (event: Event) => {
  const target = event.target as HTMLInputElement;
  if (target.files && target.files[0]) {
    const reader = new FileReader();
    reader.onload = (e) => {
      form.value.avatar = e.target?.result as string;
    };
    reader.readAsDataURL(target.files[0]);
  }
};

const resolvedSigFileRef = computed<string>({
  get: () => sigFileName.value || (form.value.signature ? 'signature-specimen.png' : ''),
  set: (val) => {
    sigFileName.value = val;
    if (!val) form.value.signature = '';
  }
});

const handleSigFileSelected = (payload: SelectedSingleFilePayload) => {
  sigFileName.value = payload.fileName;
  if (payload.dataUrl) {
    form.value.signature = payload.dataUrl;
  }
};

// â”€â”€â”€ Dual-Mode Signature Canvas System â”€â”€â”€
const signatureMode = ref<'upload' | 'draw'>('upload');
const signatureTabs = [
  { id: 'upload' as const, label: 'Upload Specimen', icon: Upload },
  { id: 'draw' as const, label: 'Draw Digital Signature', icon: PenTool }
];
const signatureCanvas = ref<HTMLCanvasElement | null>(null);
const isDrawing = ref(false);
const hasDrawn = ref(false);

const startDrawing = (e: MouseEvent | TouchEvent) => {
  const canvas = signatureCanvas.value;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  isDrawing.value = true;
  hasDrawn.value = true;
  const rect = canvas.getBoundingClientRect();
  const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
  const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
  ctx.beginPath();
  ctx.moveTo(clientX - rect.left, clientY - rect.top);
};

const draw = (e: MouseEvent | TouchEvent) => {
  if (!isDrawing.value) return;
  const canvas = signatureCanvas.value;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const rect = canvas.getBoundingClientRect();
  const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
  const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
  ctx.lineTo(clientX - rect.left, clientY - rect.top);
  ctx.strokeStyle = '#404040';
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
  if ('touches' in e) e.preventDefault();
};

const stopDrawing = () => {
  isDrawing.value = false;
};

const clearSignatureCanvas = () => {
  const canvas = signatureCanvas.value;
  if (canvas) {
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
  hasDrawn.value = false;
  form.value.signature = '';
};

const adoptDrawnSignature = () => {
  const canvas = signatureCanvas.value;
  if (!canvas) return;
  form.value.signature = canvas.toDataURL('image/png');
};

// â”€â”€â”€ Dynamic Employment Type Logic & Watchers â”€â”€â”€
const isPermanentEmployment = computed(() => {
  const t = (form.value.employment_type || '').toLowerCase();
  return t.includes('permanent') || t.includes('indefinite');
});

const isInternOrConsultant = computed(() => {
  const t = (form.value.employment_type || '').toLowerCase();
  return t.includes('intern') || t.includes('consultant');
});

const isPartTimeEmployment = computed(() => {
  const t = (form.value.employment_type || '').toLowerCase();
  return t.includes('part-time') || t.includes('part_time');
});

watch(() => form.value.employment_type, (newType) => {
  if (!newType) return;
  const val = newType.toLowerCase();
  if (val.includes('permanent') || val.includes('indefinite')) {
    form.value.contract_type = 'Indefinite Duration (Permanent)';
    form.value.end_date = '';
    form.value.probation_months = '2';
    form.value.weekly_hours = '40';
    form.value.notice_period_days = '30';
  } else if (val.includes('intern')) {
    form.value.contract_type = 'Fixed-Term / Internship Agreement';
    form.value.probation_months = '0';
    form.value.probation_end_date = '';
    form.value.weekly_hours = '30';
    form.value.notice_period_days = '7';
  } else if (val.includes('consultant')) {
    form.value.contract_type = 'Service Agreement / Independent Consultant';
    form.value.probation_months = '0';
    form.value.probation_end_date = '';
    form.value.weekly_hours = '20';
    form.value.notice_period_days = '15';
  } else if (val.includes('part-time') || val.includes('part_time')) {
    form.value.weekly_hours = '20';
    form.value.notice_period_days = '15';
  } else if (val.includes('fixed-term') || val.includes('contract') || val.includes('temporary')) {
    form.value.contract_type = 'Fixed-Term (Definite Period)';
    form.value.probation_months = '1';
    form.value.weekly_hours = '40';
    form.value.notice_period_days = '30';
  }
});

const resolvedGuaranteeFileRef = computed<string>({
  get: () => guaranteeFileName.value || (form.value.guarantee_attachment ? 'guarantee-letter.pdf' : ''),
  set: (val) => {
    guaranteeFileName.value = val;
    if (!val) form.value.guarantee_attachment = '';
  }
});

const handleGuaranteeFileSelected = (payload: SelectedSingleFilePayload) => {
  guaranteeFileName.value = payload.fileName;
  form.value.guarantee_attachment = payload.dataUrl || payload.fileName;
};

const onMedicalCertSelected = (event: Event) => {
  const target = event.target as HTMLInputElement;
  if (target.files && target.files[0]) {
    const reader = new FileReader();
    reader.onload = (e) => {
      form.value.medical_cert_attachment = e.target?.result as string;
    };
    reader.readAsDataURL(target.files[0]);
  }
};

// Fayda Verification Simulation
const verifyFayda = () => {
  if (!form.value.fayda_id) return;
  isVerifying.value = true;
  setTimeout(() => {
    isVerifying.value = false;
    isIdVerified.value = true;
  }, 600);
};

// Global Clear Form
const clearForm = () => {
  form.value = {
    avatar: '',
    signature: '',
    fayda_id: '',
    first_name: '',
    middle_name: '',
    last_name: '',
    phone: '',
    personal_email: '',
    work_email: '',
    gender: '',
    birth_date: '',
    birth_place: '',
    marital_status: '',
    blood_group: '',
    nationality_country: '',
    nationality_type: '',
    address_type: 'Residence / Primary Home',
    address_country: 'Ethiopia',
    residence_region: '',
    residence_subcity: '',
    residence_woreda: '',
    residence_kebele: '',
    residence_house_number: '',
    residence_line: '',
    residence_postal_code: '',
    address_effective_from: '',
    address_effective_to: '',
    entity_id: '',
    department_name: '',
    job_title: '',
    work_location: '',
    reports_to: '',
    employment_type: '',
    contract_type: '',
    hire_date: '',
    end_date: '',
    shift_pattern_id: 'PAT-OFF-5D',
    is_working_days_only: true,
    weekly_hours: '40',
    probation_months: '2',
    probation_end_date: '',
    notice_period_days: '30',
    tin: '',
    pension_number: '',
    notes: '',
    job_grade: 'Grade B2',
    job_grade_step: 'Step 1 (Entry)',
    salary_structure: '',
    basic_amount: '',
    currency: 'ETB',
    payroll_group: 'Standard Monthly Payroll',
    salary_effective_date: '',
    transport_allowance: '',
    housing_allowance: '',
    compensation_supervisor: '',
    bank_name: '',
    branch_name: '',
    account_number: '',
    account_holder_name: '',
    has_secondary_bank: false,
    primary_split_percent: 80,
    secondary_bank_name: '',
    secondary_account_number: '',
    secondary_account_holder_name: '',
    secondary_branch_name: '',
    has_guarantor: false,
    guarantor_party_id: null,
    guarantor_name: '',
    guarantor_phone: '',
    guarantor_id_number: '',
    guarantor_relation: '',
    guarantee_purpose: '',
    guaranteed_amount: '',
    guarantor_employer_party_id: null,
    guarantor_employer: '',
    guarantor_monthly_income: '',
    guarantee_letter_ref_no: '',
    letter_argument_date: '',
    coverage_start_date: '',
    coverage_end_date: '',
    guarantee_attachment: '',
    has_accessibility: false,
    disability_category: '',
    disability_severity: '',
    is_self_declared: false,
    affects_work_capacity: false,
    is_confidential: true,
    is_verified: false,
    medical_certificate_ref: '',
    accommodation_notes: ''
  };
  isIdVerified.value = false;
  addressesList.value = [];
  academicQualifications.value = [];
  professionalCertifications.value = [];
  priorWorkExperiences.value = [];
  technicalSkills.value = [];
  spokenLanguages.value = [];
  regulatoryClearances.value = [];
  emergencyContactsList.value = [];
  dependentsList.value = [];
  statutoryExemptionsList.value = [];
  bankAccountsList.value = [];
  salaryComponentsList.value = [];
  sections.value.regulatoryClearances = false;
  sections.value.employeeGuarantor = false;
  sections.value.workplaceAccessibility = false;
};

const handleSave = () => {
  isSaved.value = true;
  setTimeout(() => {
    router.push('/hr/employees');
  }, 400);
};

const showMoreMenu = ref(false);

const handleSaveAsDraft = () => {
  showMoreMenu.value = false;
  if ('employment_status' in form.value) {
    (form.value as any).employment_status = 'draft';
  }
  isSaved.value = true;
  setTimeout(() => {
    router.push('/hr/employees');
  }, 400);
};

const onDocumentClick = (e: MouseEvent) => {
  const target = e.target as HTMLElement;
  if (!target.closest('.header-more-menu-wrapper')) {
    showMoreMenu.value = false;
  }
};

onMounted(() => {
  document.addEventListener('click', onDocumentClick);
  if (route.query.name) {
    const parts = String(route.query.name).trim().split(' ');
    form.value.first_name = parts[0] || '';
    form.value.middle_name = parts[1] || '';
    form.value.last_name = parts.slice(2).join(' ') || '';
  }
  if (route.query.email) form.value.work_email = String(route.query.email);
  if (route.query.phone) form.value.phone = String(route.query.phone);
  if (route.query.title) form.value.job_title = String(route.query.title);
  if (route.query.type) form.value.employment_type = String(route.query.type);
});

onUnmounted(() => {
  document.removeEventListener('click', onDocumentClick);
});
</script>

<template>
  <div class="employee-create-page">
    <!-- Top Action & Breadcrumb Navigation Bar -->
    <div class="create-header-bar">
      <div class="header-left">
        <AppBreadcrumb :items="breadcrumbItems" noMargin>
          <template #badge>
            <SaveStateBadge :isSaved="isSaved" />
          </template>
        </AppBreadcrumb>
      </div>

      <div class="header-actions">
        <!-- 3-Dots Action Menu (Available for Draft support) -->
        <div class="header-more-menu-wrapper">
          <AppButton 
            variant="outline" 
            size="sm" 
            iconOnly
            @click.stop="showMoreMenu = !showMoreMenu"
            aria-label="More Options"
          >
            <MoreVertical :size="16" />
          </AppButton>
          
          <div v-if="showMoreMenu" class="header-more-dropdown" @click.stop>
            <button type="button" class="more-menu-item" @click="handleSaveAsDraft">
              <FileText :size="14" class="menu-item-icon" />
              <span>Save as Draft</span>
            </button>
          </div>
        </div>

        <AppButton variant="outline" size="sm" @click="clearForm">
          <template #icon-left><X :size="14" /></template>
          Clear Form
        </AppButton>
        <AppButton variant="primary" size="sm" @click="handleSave">
          Save
        </AppButton>
      </div>
    </div>

    <!-- Capsule / Pill Tabs Navigation Standard (BaseTabs) -->
    <div class="create-tabs-wrapper">
      <BaseTabs 
        v-model="activeTab"
        :tabs="tabs"
        size="md"
      />
    </div>

    <!-- â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• -->
    <!-- TAB 1: PERSONAL                                               -->
    <!-- â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• -->
    <div v-show="activeTab === 'personal'" class="tab-content-container">
      <!-- Master Party Card (Always Open) -->
      <div class="clean-card master-party-card">
        <!-- Avatar Section -->
        <div class="avatar-photo-row">
          <div class="avatar-circle-box">
            <img v-if="form.avatar" :src="form.avatar" class="avatar-circle-img" alt="Photo" />
            <div v-else class="no-media-content">
              <ImageIcon :size="26" class="no-media-icon" />
              <span class="no-media-text">No Media</span>
            </div>
          </div>
          <div class="avatar-meta-col">
            <input ref="fileInput" type="file" accept="image/*" class="hidden-file-input" @change="onFileSelected" />
            <AppButton variant="outline" size="sm" @click="triggerFileInput">
              Upload New Photo
            </AppButton>
            <span class="avatar-advice-text">
              At least 800Ã—800 px recommended and size should be less than 10MB. JPG or PNG is allowed
            </span>
          </div>
        </div>

        <!-- National ID Verification Row -->
        <div class="national-id-row">
          <label class="field-label">National ID</label>
          <div class="national-id-input-group">
            <div class="id-input-wrap">
              <input 
                type="text" 
                v-model="form.fayda_id" 
                class="standard-text-input" 
                @input="isIdVerified = false"
              />
            </div>
            <AppButton 
              variant="primary" 
              size="sm" 
              :disabled="!form.fayda_id || isVerifying"
              :loading="isVerifying"
              @click="verifyFayda"
            >
              {{ isIdVerified ? 'Verified' : 'Verify ID' }}
            </AppButton>
          </div>
          <p v-if="isIdVerified" class="id-verified-subtext">
            ID Verified Successfully.
          </p>
        </div>

        <!-- Employee Information Subtitle -->
        <div class="section-subtitle">Employee Information</div>

        <!-- Full Name 3-Column Grid -->
        <div class="form-grid-3">
          <FormInput label="First Name" v-model="form.first_name" required />
          <FormInput label="Middle Name" v-model="form.middle_name" />
          <FormInput label="Last Name" v-model="form.last_name" />
        </div>

        <!-- Contact Channels 3-Column Grid -->
        <div class="form-grid-3 mt-4">
          <!-- Phone Input Group (QMT 3345:3184 Leading Dropdown) -->
          <div class="form-field-wrap">
            <label class="field-label">Phone Number <span class="required-asterisk">*</span></label>
            <div class="qmt-leading-dropdown-input">
              <div class="leading-dropdown-select" title="Select Country Dial Code">
                <span class="leading-code">ET</span>
                <ChevronDown :size="14" class="leading-chevron" />
              </div>
              <input 
                type="tel" 
                v-model="form.phone" 
                class="leading-text-input"
                placeholder="+251 900 000 000"
              />
              <span class="trailing-help-wrap" title="Primary mobile phone number for authentication and notifications">
                <HelpCircle :size="16" class="text-neutral-400" />
              </span>
            </div>
          </div>

          <FormInput label="Personal Email" type="email" v-model="form.personal_email" />
          <FormInput label="Work Email" type="email" v-model="form.work_email" />
        </div>

        <!-- Gender, DOB, Marital Status, Blood Group 4-Column Grid -->
        <div class="form-grid-4 mt-4">
          <FormSelect 
            label="Gender" 
            v-model="form.gender" 
            :options="['Female', 'Male']" 
            placeholder="Select" 
            required 
          />

          <!-- Date of Birth (QMT 3345:3123 Date Input) -->
          <FormInput 
            label="Date of Birth" 
            type="date" 
            v-model="form.birth_date" 
            required 
          />

          <FormSelect 
            label="Marital Status" 
            v-model="form.marital_status" 
            :options="['Single', 'Married', 'Divorced', 'Widowed']" 
            placeholder="Select" 
          />

          <FormSelect 
            label="Blood Group" 
            v-model="form.blood_group" 
            :options="['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown']" 
            placeholder="Select" 
          />
        </div>
      </div>

      <!-- Accordion Card 2: Demographics & Citizenship -->
      <div class="clean-card">
        <div class="card-accordion-header" @click="toggleSection('demographics')">
          <span>Demographics & Citizenship</span>
          <ChevronDown v-if="sections.demographics" :size="15" class="header-chevron" />
          <ChevronRight v-else :size="15" class="header-chevron" />
        </div>
        <div v-if="sections.demographics" class="card-accordion-divider" />
        <div v-if="sections.demographics" class="card-accordion-body">
          <div class="form-grid-3">
            <FormInput label="Place of Birth" v-model="form.birth_place" />
            <FormSelect 
              label="Nationality Country" 
              v-model="form.nationality_country" 
              :options="['Ethiopia', 'Kenya', 'Uganda', 'United States', 'United Kingdom', 'Other']" 
              placeholder="Select" 
              helper-text="Determines right-to-work eligibility and applicable tax treaties."
            />
            <FormSelect 
              label="Nationality Type" 
              v-model="form.nationality_type" 
              :options="['Citizen', 'Resident Foreigner', 'Non-Resident Foreigner', 'Dual Citizen']" 
              placeholder="Select" 
            />
          </div>
        </div>
      </div>

      <!-- Accordion Card 3: Address (Matching User Settled Design) -->
      <div class="clean-card">
        <div class="card-accordion-header" @click="toggleSection('residenceAddress')">
          <span>Address</span>
          <ChevronDown v-if="sections.residenceAddress" :size="15" class="header-chevron" />
          <ChevronRight v-else :size="15" class="header-chevron" />
        </div>
        <div v-if="sections.residenceAddress" class="card-accordion-divider" />
        <div v-if="sections.residenceAddress" class="card-accordion-body address-section-body">
          <!-- Stack of Address Cards -->
          <div class="address-cards-stack">
            <div 
              v-for="(row, idx) in addressesList" 
              :key="row.id" 
              class="address-item-card"
            >
              <!-- Card Header: Pill Badge & Delete Action -->
              <div class="address-card-header">
                <span class="address-card-badge">Address {{ idx + 1 }}</span>
                <BaseButton 
                  type="button" 
                  variant="tertiary-gray" 
                  size="sm"
                  destructive
                  :icon="Trash2"
                  title="Remove Address"
                  @click="removeAddressItem(idx)" 
                />
              </div>

              <!-- Grid Row 1: Address Type | Country | Region -->
              <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                <FormSelect
                  v-model="row.address_type"
                  label="Address Type"
                  placeholder="Select Type"
                  :options="addressTypeOptions"
                />

                <FormSelect
                  v-model="row.country"
                  label="Country"
                  placeholder="Select Country"
                  :options="addressCountryOptions"
                  @change="onRowCountryChange(row)"
                />

                <FormSelect
                  v-model="row.region"
                  label="Region"
                  placeholder="Select Region"
                  :options="getRegionsForRow(row)"
                  searchable
                  @change="onRowRegionChange(row)"
                />
              </div>

              <!-- Grid Row 2: Zone | Woreda | Kebele -->
              <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mt-3">
                <FormSelect
                  v-model="row.subcity_zone"
                  label="Zone"
                  placeholder="Select Zone"
                  :options="getZonesForRow(row)"
                  searchable
                  @change="onRowZoneChange(row)"
                />

                <FormSelect
                  v-model="row.woreda"
                  label="Woreda"
                  placeholder="Select Woreda"
                  :options="getWoredasForRow(row)"
                  searchable
                  @change="onRowWoredaChange(row)"
                />

                <FormSelect
                  v-model="row.kebele"
                  label="Kebele"
                  placeholder="Select Kebele"
                  :options="getKebelesForRow(row)"
                  searchable
                  @change="onRowKebeleChange(row)"
                />
              </div>

              <!-- Grid Row 3: House Number | Street | Postal Code / P.O. Box -->
              <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mt-3">
                <FormInput
                  v-model="row.house_number"
                  label="House Number"
                  placeholder="e.g. 1045/B"
                  hint="Used for legal address records and official correspondence."
                />

                <FormInput
                  v-model="row.line"
                  label="Street"
                  placeholder="e.g. Cameroon St., Bole"
                />

                <FormInput
                  v-model="row.postal_code"
                  label="Postal Code / P.O. Box"
                  placeholder="e.g. 1176"
                />
              </div>

              <!-- Row 4: Primary Address Checkbox -->
              <div class="address-primary-row mt-3">
                <FormCheckbox 
                  :id="'address_primary_' + row.id"
                  v-model="row.is_primary"
                  label="Primary Address"
                  description="Designates this record as the employee's official primary residence for statutory tax remittance, administrative notices, and emergency routing."
                  @change="setPrimaryAddress(idx)"
                />
              </div>
            </div>
          </div>

          <!-- Empty State -->
          <div v-if="addressesList.length === 0" class="address-empty-state">
            <p class="text-sm text-neutral-500">No address configured. Click below to add an address record.</p>
          </div>

          <!-- Add Address Action Button -->
          <div class="mt-3">
            <BaseButton
              type="button"
              variant="secondary-gray"
              size="sm"
              :icon="Plus"
              @click="addAddressItem"
            >
              Add Address
            </BaseButton>
          </div>
        </div>
      </div>

      <!-- Accordion Card 4: Signature & Remarks -->
      <div class="clean-card">
        <div class="card-accordion-header" @click="toggleSection('remarksSignature')">
          <span>Signature & Remarks</span>
          <ChevronDown v-if="sections.remarksSignature" :size="15" class="header-chevron" />
          <ChevronRight v-else :size="15" class="header-chevron" />
        </div>
        <div v-if="sections.remarksSignature" class="card-accordion-divider" />
        <div v-if="sections.remarksSignature" class="card-accordion-body">
          <div class="scanned-sig-wrapper">
            <div class="flex items-center justify-between mb-3">
              <label class="qmt-form-label mb-0 text-sm font-semibold text-[#404040]">Legal Specimen Signature</label>
              <div class="sig-mode-switch">
                <BaseTabs
                  v-model="signatureMode"
                  :tabs="signatureTabs"
                  type="underline"
                  size="sm"
                  color="brand"
                />
              </div>
            </div>

            <!-- Mode 1: Upload File (QMT Dropzone 3345:4137) -->
            <div v-if="signatureMode === 'upload'">
              <FormFileUpload
                v-model:file-ref="resolvedSigFileRef"
                :preview-url="form.signature"
                size="md"
                single
                show-image-preview
                accept="image/*"
                formats="PNG, JPG, or SVG up to 10 MB"
                @file-selected="handleSigFileSelected"
                @remove-file="form.signature = ''; sigFileName = ''"
              />
            </div>

            <!-- Mode 2: Draw on Canvas -->
            <div v-else class="sig-draw-container">
              <div v-if="form.signature && !isDrawing && !hasDrawn" class="sig-adopted-box">
                <div class="flex items-center justify-between p-2.5 bg-emerald-50 border border-emerald-200 rounded-md mb-2">
                  <div class="flex items-center gap-2 text-xs font-semibold text-emerald-800">
                    <Check :size="14" class="text-emerald-600" />
                    <span>Digital Signature Adopted & Stored</span>
                  </div>
                  <BaseButton 
                    type="button" 
                    variant="tertiary-gray" 
                    size="xs" 
                    destructive 
                    @click="clearSignatureCanvas"
                  >
                    Redraw / Clear
                  </BaseButton>
                </div>
                <div class="p-3 bg-white border border-neutral-200 rounded-md flex justify-center items-center h-28">
                  <img :src="form.signature" class="max-h-24 max-w-full object-contain" alt="Adopted Digital Signature" />
                </div>
              </div>

              <div v-else>
                <div class="sig-canvas-header mb-1.5 flex items-center justify-between text-xs text-neutral-500">
                  <span>Sign within the box below using mouse or stylus:</span>
                  <BaseButton 
                    type="button" 
                    variant="tertiary-gray" 
                    size="xs" 
                    @click="clearSignatureCanvas"
                  >
                    Clear Canvas
                  </BaseButton>
                </div>
                <div class="sig-canvas-wrapper">
                  <canvas 
                    ref="signatureCanvas" 
                    width="500" 
                    height="130" 
                    class="sig-canvas"
                    @mousedown="startDrawing"
                    @mousemove="draw"
                    @mouseup="stopDrawing"
                    @mouseleave="stopDrawing"
                    @touchstart="startDrawing"
                    @touchmove="draw"
                    @touchend="stopDrawing"
                  ></canvas>
                </div>
                <div class="flex items-center justify-between mt-3">
                  <span class="text-xs text-neutral-500">Merged onto payslips, contracts, and letters.</span>
                  <div class="flex items-center gap-2">
                    <BaseButton 
                      type="button" 
                      variant="secondary-gray" 
                      size="sm" 
                      @click="clearSignatureCanvas"
                    >
                      Clear
                    </BaseButton>
                    <BaseButton 
                      type="button" 
                      variant="primary" 
                      size="sm" 
                      :icon="Check" 
                      @click="adoptDrawnSignature"
                    >
                      Adopt Signature
                    </BaseButton>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div class="remark-editor-wrapper mt-4">
            <FormRichText
              v-model="form.notes"
              label="Remark"
              placeholder="Enter remarks or background notes..."
              :max-length="5000"
            />
          </div>
        </div>
      </div>

      <!-- Card 5: Disability & Accommodations -->
      <div class="clean-card">
        <div class="card-accordion-header" @click="toggleSection('workplaceAccessibility')">
          <span>Disability & Accommodations</span>
          <ChevronDown v-if="sections.workplaceAccessibility" :size="15" class="header-chevron" />
          <ChevronRight v-else :size="15" class="header-chevron" />
        </div>
        <div v-if="sections.workplaceAccessibility" class="card-accordion-divider" />
        <div v-if="sections.workplaceAccessibility" class="card-accordion-body">
          <p class="child-sub-desc mb-4">Record employee disability classifications, medical board verification, and approved workplace accommodations.</p>

          <!-- Row 1 (3 cols) -->
          <div class="form-grid-3">
            <FormSelect 
              label="Disability Category" 
              v-model="form.disability_category" 
              :options="['Physical Impairment', 'Visual Impairment', 'Hearing Impairment', 'Speech Impairment', 'Intellectual Impairment', 'Psychosocial Condition', 'Multiple Impairments', 'Other Impairment']" 
               
              helper-text="Primary impairment category that guides ergonomic, software, and facility accessibility adjustments."
            />
            <FormSelect 
              label="Severity Level" 
              v-model="form.disability_severity" 
              :options="['Mild Impairment', 'Moderate Impairment', 'Severe Impairment']" 
               
              helper-text="Operational classification for adaptive workplace provisions."
            />
            <FormInput 
              label="Medical Board / MOLS Certificate Ref" 
              v-model="form.medical_certificate_ref" 
              helper-text="Official document identifier issued by the certifying clinical provider or medical authority."
            />
          </div>

          <!-- Row 2: Statutory & Medical Certification Flags -->
          <div class="form-grid-2 mt-4 pt-1">
            <FormCheckbox 
              id="isSelfDeclared"
              v-model="form.is_self_declared" 
              label="Self-Declared Condition"
              description="Indicates the condition was declared directly by the employee rather than certified by an accredited medical board."
            />
            <FormCheckbox 
              id="affectsWorkCapacity"
              v-model="form.affects_work_capacity" 
              label="Affects Daily Work Capacity"
              description="Determines whether core duties, heavy physical tasks, or shift schedules require operational adaptation."
            />
            <FormCheckbox 
              id="isConfidential"
              v-model="form.is_confidential" 
              label="Confidential Medical Record"
              description="Restricts record visibility strictly to authorized HR medical officers to protect diagnostic privacy."
            />
            <FormCheckbox 
              id="isVerified"
              v-model="form.is_verified" 
              label="Medically Verified by HR"
              description="Confirms HR compliance has inspected and authenticated the official hospital medical board or MOLS certificate."
            />
          </div>

          <!-- Row 3: Approved Workplace Accommodations / Assistive Tools -->
          <div class="remark-editor-wrapper mt-4">
            <FormRichText
              v-model="form.accommodation_notes"
              label="Approved Workplace Accommodations / Assistive Tools"
              placeholder="Document specific accommodation requirements, equipment specifications, or adjustments..."
              :max-length="5000"
            />
          </div>
        </div>
      </div>
    </div>

    <!-- â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• -->
    <!-- TAB 2: EMPLOYMENT                                             -->
    <!-- â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• -->
    <div v-show="activeTab === 'job'" class="tab-content-container">
      <!-- Accordion Card 1: Organizational Placement -->
      <div class="clean-card">
        <div class="card-accordion-header" @click="toggleSection('orgPlacement')">
          <span>Organizational Placement</span>
          <ChevronDown v-if="sections.orgPlacement" :size="15" class="header-chevron" />
          <ChevronRight v-else :size="15" class="header-chevron" />
        </div>
        <div v-if="sections.orgPlacement" class="card-accordion-divider" />
        <div v-if="sections.orgPlacement" class="card-accordion-body">
          <div class="form-grid-3">
            <FormSelect 
              label="Employee Entity" 
              v-model="form.entity_id" 
              :options="['Haleta Addis Ababa HQ', 'Haleta Hawassa Branch', 'Haleta Bahir Dar Factory', 'Haleta Dire Dawa Outlet']" 
               
              helper-text="The contracting legal entity that controls cost center allocation, labor policies, and payroll jurisdiction."
            />
            <FormSelect 
              label="Assigned Department" 
              v-model="form.department_name" 
              :options="['Finance & Accounts', 'Human Resources', 'Treasury', 'Supply Chain & Logistics', 'Operations & Processing', 'Engineering & IT']" 
               
            />
            <FormSelect 
              label="Job Position" 
              v-model="form.job_title" 
              :options="['Junior Auditor', 'Financial Accountant', 'Chief Accountant', 'Treasury Officer', 'HR Officer', 'Senior HR Specialist', 'Procurement Officer', 'Supply Chain Analyst', 'Operations Supervisor', 'Senior Cashier', 'Software Engineer']" 
               
            />
          </div>

          <div class="card-row-divider" />

          <div class="form-grid-2">
            <FormSelect 
              label="Work Location / Branch" 
              v-model="form.work_location" 
              :options="['Addis Ababa - Main Campus', 'Bole Branch Office', 'Hawassa Industrial Park', 'Bahir Dar Plant', 'Dire Dawa Hub']" 
               
            />
            <FormSelect 
              label="Direct Supervisor" 
              v-model="form.reports_to" 
              :options="['Selamawit Bekele (Head of HR)', 'Abebe Kebede (Finance Director)', 'Dawit Alemu (Operations Manager)', 'Meron Tadesse (Senior HR Specialist)']" 
               
              helper-text="Direct line manager responsible for attendance, leave approvals, and appraisals."
            />
          </div>
        </div>
      </div>

      <!-- Accordion Card 2: Contract & Working Hours -->
      <div class="clean-card">
        <div class="card-accordion-header" @click="toggleSection('contractDetails')">
          <span>Contract & Working Hours</span>
          <ChevronDown v-if="sections.contractDetails" :size="15" class="header-chevron" />
          <ChevronRight v-else :size="15" class="header-chevron" />
        </div>
        <div v-if="sections.contractDetails" class="card-accordion-divider" />
        <div v-if="sections.contractDetails" class="card-accordion-body">
          <!-- Contextual Employment Type Guidance Banner -->
          <div v-if="form.employment_type" class="mb-4 p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-start gap-2.5 text-xs text-slate-700">
            <Info :size="15" class="text-blue-600 shrink-0 mt-0.5" />
            <div>
              <span v-if="isPermanentEmployment">
                <strong>Permanent Staff:</strong> Indefinite tenure under Ethiopian Labour Proclamation. Mandatory POESSA social security pension (7% employee / 11% employer). Probation evaluation is up to 90 days.
              </span>
              <span v-else-if="form.employment_type.includes('Contract') || form.employment_type.includes('Temporary')">
                <strong>Fixed-Term Engagement:</strong> Definite duration engagement. Requires explicit contract expiration date and milestone/renewal terms.
              </span>
              <span v-else-if="form.employment_type.includes('Intern')">
                <strong>Student Internship:</strong> Practical education training agreement. Exempt from POESSA social security pension; probation trial is not applicable.
              </span>
              <span v-else-if="form.employment_type.includes('Consultant')">
                <strong>Professional Consultancy:</strong> Independent retainer agreement. Subject to 2% withholding tax; exempt from social security pension.
              </span>
              <span v-else-if="isPartTimeEmployment">
                <strong>Part-Time Staff:</strong> Reduced working schedule. Weekly working hours determine pro-rata benefits and statutory eligibility.
              </span>
            </div>
          </div>

          <div class="form-grid-2">
            <FormSelect 
              label="Employment Type" 
              v-model="form.employment_type" 
              :options="[
                'Permanent / Indefinite',
                'Fixed-Term Contract',
                'Temporary / Daily Labor',
                'Student Intern',
                'Professional Consultant',
                'Part-Time Staff'
              ]" 
               
            />
            <FormSelect 
              label="Legal Contract Type" 
              v-model="form.contract_type" 
              :options="[
                'Indefinite Duration (Permanent)',
                'Fixed-Term (Definite Period)',
                'Fixed-Term / Internship Agreement',
                'Service Agreement / Independent Consultant',
                'Project-Based',
                'Casual / Daily Labor'
              ]" 
               
              helper-text="Contractual engagement type that governs notice periods, severance entitlements, and renewal obligations."
            />
          </div>

          <div class="form-grid-4 mt-4">
            <FormInput 
              label="Contract Start Date" 
              type="date" 
              v-model="form.hire_date" 
            />

            <div v-if="isPermanentEmployment" class="form-field-wrap">
              <label class="field-label">Contract Expiration Date</label>
              <div class="date-composite-disabled">
                <span class="text-xs text-slate-500 font-medium">Indefinite Duration (N/A)</span>
              </div>
            </div>
            <FormInput 
              v-else 
              label="Contract Expiration Date" 
              type="date" 
              v-model="form.end_date" 
              required 
            />

            <FormSelect 
              label="Assigned Shift" 
              v-model="form.shift_pattern_id" 
              :options="[
                'PAT-OFF-5D (Office Mon-Fri 08:30-17:30)',
                'PAT-RETAIL-6D (Retail 6-Day Rota)',
                'PAT-2M2E2O (Plant 2-Morn / 2-Eve / 2-Off)',
                'PAT-GUARD-4C (Security Guard 4-Day Cycle)',
                'PAT-SHOP-6D (Commercial Outlet 6-Day)'
              ]" 
               
            />

            <FormInput 
              label="Weekly Hour" 
              type="number" 
              v-model="form.weekly_hours" 
              :helper-text="isPartTimeEmployment ? 'Part-time schedule (typical 20-30 hrs)' : undefined"
            />
          </div>

          <div v-if="!isInternOrConsultant" class="form-grid-3 mt-4">
            <FormInput 
              label="Probation Period (Month)" 
              type="number" 
              v-model="form.probation_months" 
              helper-text="Defined trial period for performance evaluation before full employment confirmation."
            />
            <FormInput 
              label="Planned Probation End Date" 
              type="date" 
              v-model="form.probation_end_date" 
              readonly 
            />
            <FormInput 
              label="Notice Period (Days)" 
              type="number" 
              v-model="form.notice_period_days" 
            />
          </div>
          <div v-else class="p-3 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-500 mt-4 flex items-center gap-2">
            <Info :size="14" class="text-slate-400 shrink-0" />
            <span>Probation trial evaluation is not applicable for {{ form.employment_type || 'this employment type' }}.</span>
          </div>

          <!-- Working Days Only Standalone Checkbox -->
          <div class="mt-4">
            <FormCheckbox 
              id="isWorkingDaysOnly"
              v-model="form.is_working_days_only" 
              label="Working Days Only"
              description="Enable this if employment follows a 5-day workweek where Saturday is a non-working rest day. Disable for a standard 6-day workweek where Saturday is an ordinary working day."
            />
          </div>
        </div>
      </div>
    </div>

    <!-- â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• -->
    <!-- TAB 3: COMPENSATION (Matching Screenshot 1)                   -->
    <!-- â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• -->
    <div v-show="activeTab === 'compensation'" class="tab-content-container">
      <!-- Accordion Card 1: Base Salary & Pay Scale -->
      <div class="clean-card">
        <div class="card-accordion-header" @click="toggleSection('remuneration')">
          <span>Base Salary & Pay Scale</span>
          <ChevronDown v-if="sections.remuneration" :size="15" class="header-chevron" />
          <ChevronRight v-else :size="15" class="header-chevron" />
        </div>
        <div v-if="sections.remuneration" class="card-accordion-divider" />
        <div v-if="sections.remuneration" class="card-accordion-body">
          <!-- Row 1: Grade, Step, Salary Structure Template -->
          <div class="form-grid-3">
            <FormSelect 
              label="Job Pay Grade" 
              v-model="form.job_grade" 
              :options="['Grade A1', 'Grade A2', 'Grade B1', 'Grade B2', 'Grade C1', 'Grade C2', 'Grade D1']" 
              :disabled="true"
               
              helper-text="Determined automatically by the assigned job position."
            />
            <FormSelect 
              label="Grade Scale Steps" 
              v-model="form.job_grade_step" 
              :options="availableGradeSteps" 
               
              helper-text="Discrete step increment inside the position's grade ladder."
            />
            <FormSelect 
              label="Salary Structure Template" 
              v-model="form.salary_structure" 
              :options="['Standard Professional Package', 'Executive & Management Package', 'Plant & Factory Staff Package', 'Sales & Field Package']" 
               
              helper-text="Standard compensation template that auto-populates base salary and recurring allowances."
            />
          </div>

          <!-- Row 2: Monthly Base Salary, Currency, Payroll Processing Group -->
          <div class="form-grid-3 mt-4">
            <FormInput 
              label="Monthly Base Salary (ETB)" 
              type="number" 
              v-model="form.basic_amount" 
              helper-text="Fixed gross monthly salary that serves as the base for overtime, pension, and income tax calculations."
            />
            <FormSelect 
              label="Currency" 
              v-model="form.currency" 
              :options="['ETB', 'USD', 'EUR', 'GBP', 'KES', 'AED']" 
               
            />
            <FormSelect 
              label="Payroll Processing Group" 
              v-model="form.payroll_group" 
              :options="['Standard Monthly Payroll', 'Executive & Management', 'Plant & Factory Staff', 'Daily / Casual Payroll']" 
               
              helper-text="Assigned payroll cycle that determines pay frequency, cut-off dates, and disbursement approval routing."
            />
          </div>

          <!-- Row 3: Package Authorized By, Salary Effective Date, Effective Until -->
          <div class="form-grid-3 mt-4">
            <FormSelect 
              label="Package Authorized By" 
              v-model="form.compensation_supervisor" 
              :options="['Selamawit Bekele (Head of HR)', 'Abebe Kebede (Finance Director)', 'Dawit Alemu (Operations Manager)']" 
               
              helper-text="Designated officer who approved this compensation package offer."
            />
            <FormInput 
              label="Salary Effective Date" 
              type="date" 
              v-model="form.salary_effective_date" 
            />
            <FormInput 
              label="Effective Until" 
              type="date" 
              v-model="form.salary_effective_until" 
            />
          </div>

        </div>
      </div>

      <!-- Accordion Card 2: Allowances & Benefits -->
      <div class="clean-card">
        <div class="card-accordion-header" @click="toggleSection('allowances')">
          <div class="flex items-center gap-3">
            <span>Allowances & Benefits</span>
            <BaseBadge color="blue" size="sm">
              {{ salaryComponentsList.length }} {{ salaryComponentsList.length === 1 ? 'allowance' : 'allowances' }}
            </BaseBadge>
          </div>
          <div class="flex items-center gap-3">
            <BaseBadge v-if="grossStartingPackage" color="success" size="sm">
              Total Monthly Gross: {{ grossStartingPackage.toLocaleString() }} ETB
            </BaseBadge>
            <ChevronDown v-if="sections.allowances" :size="15" class="header-chevron" />
            <ChevronRight v-else :size="15" class="header-chevron" />
          </div>
        </div>
        <div v-if="sections.allowances" class="card-accordion-divider" />
        <div v-if="sections.allowances" class="card-accordion-body">
          <p class="card-plain-desc">Configure monthly recurring cash allowances (transport, housing, hardship, representation) and non-base earnings attached to this employee's salary package.</p>

          <DynamicSubTable
            v-model="salaryComponentsList"
            :columns="salaryComponentsColumns"
            entity-name="Allowance"
            entity-name-plural="Allowances"
            empty-text="No Recurring Allowances Added (Basic Salary Only)"
            :new-row-factory="() => createBlankRow('salaryComponentsList')"
            :default-initial-row="true"
          >
            <template #cell-amount="{ row }">
              <div class="relative flex items-center">
                <input type="number" v-model="row.amount" class="cell-inline-input pr-9" />
                <span class="absolute right-2 text-qmt-xs font-semibold text-neutral-400 select-none pointer-events-none">
                  {{ row.calc_type === 'Percentage of Basic' ? '%' : 'ETB' }}
                </span>
              </div>
            </template>
          </DynamicSubTable>
        </div>
      </div>

      <!-- Accordion Card 3: Bank & Payment Accounts -->
      <div class="clean-card">
        <div class="card-accordion-header" @click="toggleSection('primaryBank')">
          <span>Bank & Payment Accounts</span>
          <ChevronDown v-if="sections.primaryBank" :size="15" class="header-chevron" />
          <ChevronRight v-else :size="15" class="header-chevron" />
        </div>
        <div v-if="sections.primaryBank" class="card-accordion-divider" />
        <div v-if="sections.primaryBank" class="card-accordion-body">
          <p class="card-plain-desc">Configure direct deposit bank accounts, mobile wallets, and payment percentage splits for payroll disbursement.</p>

          <DynamicSubTable
            v-model="bankAccountsList"
            :columns="bankAccountsColumns"
            entity-name="Bank Account"
            entity-name-plural="Bank Accounts"
            empty-text="No Account Configured (Disbursed in Cash)"
            :new-row-factory="() => createBlankRow('bankAccountsList')"
            :default-initial-row="true"
          >
            <template #cell-is_primary="{ row, index }">
              <div class="flex items-center justify-center h-full w-full">
                <FormCheckbox 
                  :model-value="row.is_primary" 
                  @update:model-value="setPrimaryAccount(index)" 
                  title="Primary Account"
                />
              </div>
            </template>
          </DynamicSubTable>
        </div>
      </div>
    </div>

    <!-- â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• -->
    <!-- TAB 4: QUALIFICATIONS & CREDENTIALS                           -->
    <!-- â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• -->
    <div v-show="activeTab === 'credentials'" class="tab-content-container">
      <!-- Card 1: Academic Qualifications -->
      <div class="clean-card">
        <div class="card-accordion-header" @click="toggleSection('academicQualifications')">
          <span>Academic Qualifications</span>
          <ChevronDown v-if="sections.academicQualifications" :size="15" class="header-chevron" />
          <ChevronRight v-else :size="15" class="header-chevron" />
        </div>
        <div v-if="sections.academicQualifications" class="card-accordion-divider" />
        <div v-if="sections.academicQualifications" class="card-accordion-body">
          <DynamicSubTable
            v-model="academicQualifications"
            :columns="academicQualificationsColumns"
            entity-name="Academic Qualification"
            entity-name-plural="Academic Qualifications"
            empty-text="No Academic Qualifications Added"
            :new-row-factory="() => createBlankRow('academicQualifications')"
            :default-initial-row="true"
          />
        </div>
      </div>

      <!-- Card 2: Certifications & Licenses -->
      <div class="clean-card">
        <div class="card-accordion-header" @click="toggleSection('professionalCertifications')">
          <span>Certifications & Licenses</span>
          <ChevronDown v-if="sections.professionalCertifications" :size="15" class="header-chevron" />
          <ChevronRight v-else :size="15" class="header-chevron" />
        </div>
        <div v-if="sections.professionalCertifications" class="card-accordion-divider" />
        <div v-if="sections.professionalCertifications" class="card-accordion-body">
          <DynamicSubTable
            v-model="professionalCertifications"
            :columns="professionalCertificationsColumns"
            entity-name="Professional Certification"
            entity-name-plural="Professional Certifications"
            empty-text="No Professional Certifications Added"
            :new-row-factory="() => createBlankRow('professionalCertifications')"
            :default-initial-row="true"
          />
        </div>
      </div>

      <!-- Card 3: Work Experience -->
      <div class="clean-card">
        <div class="card-accordion-header" @click="toggleSection('priorWorkExperience')">
          <span>Work Experience</span>
          <ChevronDown v-if="sections.priorWorkExperience" :size="15" class="header-chevron" />
          <ChevronRight v-else :size="15" class="header-chevron" />
        </div>
        <div v-if="sections.priorWorkExperience" class="card-accordion-divider" />
        <div v-if="sections.priorWorkExperience" class="card-accordion-body">
          <DynamicSubTable
            v-model="priorWorkExperiences"
            :columns="priorWorkExperiencesColumns"
            entity-name="Work Experience"
            entity-name-plural="Work Experiences"
            empty-text="No Prior Work Experiences Added"
            :new-row-factory="() => createBlankRow('priorWorkExperiences')"
            :default-initial-row="true"
          />
        </div>
      </div>

      <!-- Card 4: Skills & Languages -->
      <div class="clean-card">
        <div class="card-accordion-header" @click="toggleSection('skillsLanguages')">
          <span>Skills & Languages</span>
          <ChevronDown v-if="sections.skillsLanguages" :size="15" class="header-chevron" />
          <ChevronRight v-else :size="15" class="header-chevron" />
        </div>
        <div v-if="sections.skillsLanguages" class="card-accordion-divider" />
        <div v-if="sections.skillsLanguages" class="card-accordion-body">
          <div class="sub-section-title">Technical Skills</div>
          <p class="table-section-desc">Select practical capabilities and expertise level.</p>

          <DynamicSubTable
            v-model="technicalSkills"
            :columns="technicalSkillsColumns"
            entity-name="Technical Skill"
            entity-name-plural="Technical Skills"
            empty-text="No Technical Skills Added"
            :new-row-factory="() => createBlankRow('technicalSkills')"
            :default-initial-row="true"
          />

          <div class="sub-section-title mt-6">Spoken Languages</div>
          <p class="table-section-desc">Multilingual capabilities for client and team operations.</p>

          <DynamicSubTable
            v-model="spokenLanguages"
            :columns="spokenLanguagesColumns"
            entity-name="Spoken Language"
            entity-name-plural="Spoken Languages"
            empty-text="No Spoken Languages Added"
            :new-row-factory="() => createBlankRow('spokenLanguages')"
            :default-initial-row="true"
          />
        </div>
      </div>
    </div>

    <!-- â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• -->
    <!-- TAB 5: COMPLIANCE (Matching Screenshot 4)                     -->
    <!-- â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• -->
    <div v-show="activeTab === 'compliance'" class="tab-content-container">
      <!-- Card 1: Statutory Registration -->
      <div class="clean-card">
        <div class="card-accordion-header" @click="toggleSection('statutoryRegistration')">
          <span>Statutory Registration</span>
          <ChevronDown v-if="sections.statutoryRegistration" :size="15" class="header-chevron" />
          <ChevronRight v-else :size="15" class="header-chevron" />
        </div>
        <div v-if="sections.statutoryRegistration" class="card-accordion-divider" />
        <div v-if="sections.statutoryRegistration" class="card-accordion-body">
          <div class="form-grid-2">
            <FormInput label="TIN Number" type="number" v-model="form.tin" />
            <FormInput 
              label="POESSA Pension Number" 
              type="number"
              v-model="form.pension_number" 
              helper-text="Official registration number required for automated pension contribution calculation and statutory remittance."
            />
          </div>

          <!-- Dynamic Child Sub-Table: Tax & Pension Exemptions -->
          <div class="mt-5">
            <div class="mb-2">
              <span class="field-label block font-semibold text-neutral-700">Tax & Pension Exemptions</span>
              <p class="table-section-desc mb-0">Record authorized tax or pension exemptions (e.g. bilateral expatriate pension waiver, diplomatic tax status, or re-hired retirees).</p>
            </div>

            <DynamicSubTable
              v-model="statutoryExemptionsList"
              :columns="statutoryExemptionsColumns"
              entity-name="Statutory Exemption"
              entity-name-plural="Statutory Exemptions"
              empty-text="No Statutory Exemptions Added"
              :new-row-factory="() => createBlankRow('statutoryExemptionsList')"
              :default-initial-row="true"
            />
          </div>
        </div>
      </div>

      <!-- Card 2: Statutory Clearances & Compliance -->
      <div class="clean-card">
        <div class="card-accordion-header" @click="toggleSection('regulatoryClearances')">
          <span>Statutory Clearances & Compliance</span>
          <ChevronDown v-if="sections.regulatoryClearances" :size="15" class="header-chevron" />
          <ChevronRight v-else :size="15" class="header-chevron" />
        </div>
        <div v-if="sections.regulatoryClearances" class="card-accordion-divider" />
        <div v-if="sections.regulatoryClearances" class="card-accordion-body">
          <p class="child-sub-desc mb-4">Record mandatory pre-employment medical checks, police background clearances, work permits, and statutory compliance verifications.</p>

          <DynamicSubTable
            v-model="regulatoryClearances"
            :columns="regulatoryClearancesColumns"
            entity-name="Clearance Item"
            entity-name-plural="Clearance Items"
            empty-text="No Clearances or Compliance Records Added"
            :new-row-factory="() => createBlankRow('regulatoryClearances')"
            :default-initial-row="true"
          >
            <template #cell-expiry_date="{ row }">
              <input type="date" v-model="row.expiry_date" class="cell-inline-input" />
            </template>
          </DynamicSubTable>
        </div>
      </div>

      <!-- Card 2: Employee Guarantor -->
      <div class="clean-card">
        <div class="card-accordion-header" @click="toggleSection('employeeGuarantor')">
          <span>Employee Guarantor</span>
          <ChevronDown v-if="sections.employeeGuarantor" :size="15" class="header-chevron" />
          <ChevronRight v-else :size="15" class="header-chevron" />
        </div>
        <div v-if="sections.employeeGuarantor" class="card-accordion-divider" />
        <div v-if="sections.employeeGuarantor" class="card-accordion-body">
          <p class="child-sub-desc mb-4">Required under Company Risk Policy for roles with cash handling, asset custody, storekeeping, or company study bonds.</p>

          <!-- Dynamic Position Guarantee Requirement Alert Banner (Shown if required by role) -->
          <div v-if="currentPositionGuarantee?.required" class="guarantee-requirement-banner mb-4">
            <div class="banner-icon-col">
              <ShieldAlert :size="20" class="text-amber-600" />
            </div>
            <div class="banner-body">
              <div class="banner-top-row">
                <div class="banner-title-group">
                  <span class="banner-title">Mandatory Position Surety Required</span>
                  <span class="banner-role-tag">{{ form.job_title }}</span>
                </div>
                <div class="banner-badge-group">
                  <span class="banner-amount-badge">Required: {{ currentPositionGuarantee.amount.toLocaleString() }} ETB</span>
                </div>
              </div>
              <p class="banner-reason">{{ currentPositionGuarantee.reason }}</p>
              <div class="banner-footer-row">
                <BaseButton 
                  v-if="form.guaranteed_amount !== currentPositionGuarantee.amount.toString()" 
                  type="button" 
                  variant="primary" 
                  size="sm"
                  @click="applyPositionGuarantee"
                >
                  Apply Required Amount ({{ currentPositionGuarantee.amount.toLocaleString() }} ETB)
                </BaseButton>
                <BaseBadge v-else color="success" size="sm">
                  <template #icon-left><Check :size="13" /></template>
                  Requirement Amount Matched
                </BaseBadge>
              </div>
            </div>
          </div>

          <!-- Row 1: 3 columns -->
          <div class="form-grid-3">
            <FormCombobox 
              label="Guarantor Full Name" 
              v-model="form.guarantor_name" 
              v-model:selectedId="form.guarantor_party_id"
              :options="guarantorPartyOptions"
              placeholder="Select"
              search-placeholder="Search by name or phone..."
              create-label="Create and Continue"
              helper-text="Search by name or phone, or click â€œ+ Create and Continueâ€ if not found."
              @select="onGuarantorPartySelected"
            />
            <FormInput 
              label="Guarantor Phone Number" 
              v-model="form.guarantor_phone" 
              helper-text="Primary contact line for official notifications."
            />
            <FormInput 
              label="Guarantor National ID / Kebele / TIN" 
              v-model="form.guarantor_id_number" 
            />
          </div>

          <!-- Row 2: 3 columns -->
          <div class="form-grid-3 mt-4">
            <FormSelect 
              label="Relationship to Employee" 
              v-model="form.guarantor_relation" 
              :options="['Spouse', 'Parent', 'Child', 'Sibling', 'Relative', 'Colleague', 'Friend']" 
               
            />
            <FormSelect 
              label="Guarantee Purpose" 
              v-model="form.guarantee_purpose" 
              :options="['Cash Handling Surety (Cashier / Treasury)', 'Asset Custody (Storekeeper / Warehouse)', 'Staff Loan / Financial Collateral', 'Company Study / Training Bond', 'General Employment Surety']" 
               
            />
            <FormInput 
              label="Guaranteed Amount (ETB)" 
              v-model="form.guaranteed_amount" 
              helper-text="Maximum amount the guarantor is liable for in the event of contractual default or breach."
            />
          </div>

          <!-- Row 3: 3 columns -->
          <div class="form-grid-3 mt-4">
            <FormCombobox 
              label="Guarantor Employer Organization" 
              v-model="form.guarantor_employer" 
              v-model:selectedId="form.guarantor_employer_party_id"
              :options="employerOrganizationOptions"
              placeholder="Select"
              search-placeholder="Search by name or phone..."
              create-label="Create and Continue"
              helper-text="Search by name or phone, or click â€œ+ Create and Continueâ€ if not found."
              @select="onGuarantorEmployerSelected"
            />
            <FormInput 
              label="Guarantor Monthly Income (ETB)" 
              v-model="form.guarantor_monthly_income" 
              helper-text="Verified monthly earnings backing the surety pledge to ensure financial capacity."
            />
            <FormInput 
              label="Official Guarantee Letter Ref No." 
              v-model="form.guarantee_letter_ref_no" 
            />
          </div>

          <!-- Row 4: 3 columns (Dates) -->
          <div class="form-grid-3 mt-4">
            <div class="form-field-wrap">
              <label class="field-label">Letter Agreement Date</label>
              <div class="date-composite-input">
                <Calendar :size="15" class="date-cal-icon" />
                <input type="text" v-model="form.letter_agreement_date" class="date-field-inner"  />
                <span class="gc-badge">GC</span>
              </div>
            </div>

            <div class="form-field-wrap">
              <label class="field-label">Coverage Start Date</label>
              <div class="date-composite-input">
                <Calendar :size="15" class="date-cal-icon" />
                <input type="text" v-model="form.coverage_start_date" class="date-field-inner"  />
                <span class="gc-badge">GC</span>
              </div>
            </div>

            <div class="form-field-wrap">
              <label class="field-label">Coverage End Date</label>
              <div class="date-composite-input">
                <Calendar :size="15" class="date-cal-icon" />
                <input type="text" v-model="form.coverage_end_date" class="date-field-inner"  />
                <span class="gc-badge">GC</span>
              </div>
            </div>
          </div>

          <!-- Row 5: Signed Guarantee Letter (QMT Dropzone 3345:4137) -->
          <div class="scanned-sig-wrapper mt-4">
            <FormFileUpload
              v-model:file-ref="resolvedGuaranteeFileRef"
              :preview-url="form.guarantee_attachment.startsWith('data:image/') ? form.guarantee_attachment : ''"
              label="Signed Guarantee Letter"
              optional
              size="md"
              single
              show-image-preview
              accept="image/*,.pdf"
              formats="PDF, PNG, JPG up to 10 MB"
              @file-selected="handleGuaranteeFileSelected"
              @remove-file="form.guarantee_attachment = ''; guaranteeFileName = ''"
            />
          </div>
        </div>
      </div>
    </div>

    <!-- â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• -->
    <!-- TAB 6: FAMILY (Matching Screenshot 1)                         -->
    <!-- â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• -->
    <div v-show="activeTab === 'family'" class="tab-content-container">
      <!-- Card 1: Emergency Contacts -->
      <div class="clean-card">
        <div class="card-accordion-header" @click="toggleSection('emergencyContacts')">
          <span>Emergency Contacts</span>
          <ChevronDown v-if="sections.emergencyContacts" :size="15" class="header-chevron" />
          <ChevronRight v-else :size="15" class="header-chevron" />
        </div>
        <div v-if="sections.emergencyContacts" class="card-accordion-divider" />
        <div v-if="sections.emergencyContacts" class="card-accordion-body">
          <DynamicSubTable
            v-model="emergencyContactsList"
            :columns="emergencyContactsColumns"
            entity-name="Emergency Contact"
            entity-name-plural="Emergency Contacts"
            empty-text="No Emergency Contacts Added"
            :new-row-factory="() => createBlankRow('emergencyContactsList')"
            :default-initial-row="true"
          />
        </div>
      </div>

      <!-- Card 2: Dependents & Beneficiaries -->
      <div class="clean-card">
        <div class="card-accordion-header" @click="toggleSection('dependents')">
          <span>Dependents & Insurance Beneficiaries</span>
          <ChevronDown v-if="sections.dependents" :size="15" class="header-chevron" />
          <ChevronRight v-else :size="15" class="header-chevron" />
        </div>
        <div v-if="sections.dependents" class="card-accordion-divider" />
        <div v-if="sections.dependents" class="card-accordion-body">
          <DynamicSubTable
            v-model="dependentsList"
            :columns="dependentsColumns"
            entity-name="Dependent"
            entity-name-plural="Dependents"
            empty-text="No Dependents or Beneficiaries Added"
            :new-row-factory="() => createBlankRow('dependentsList')"
            :default-initial-row="true"
          >
            <template #cell-birth_date="{ row }">
              <input type="date" v-model="row.birth_date" class="cell-inline-input" />
            </template>
            <template #cell-is_beneficiary="{ row }">
              <div class="flex items-center justify-center h-full w-full">
                <FormCheckbox 
                  v-model="row.is_beneficiary" 
                  title="Included in healthcare insurance and pension survivor benefits"
                />
              </div>
            </template>
          </DynamicSubTable>
        </div>
      </div>
    </div>


    <!-- Floating Bulk Action Bar (Matching Images 1 & 2) -->
    <TableFloatingBar 
      :show="floatingSelectedCount > 0"
      :selected-count="floatingSelectedCount"
      :total-count="floatingTotalCount"
      @select-all="handleFloatingSelectAll"
      @duplicate="handleFloatingDuplicate"
      @edit="handleFloatingEdit"
      @delete="handleFloatingDelete"
      @change-status="handleFloatingChangeStatus"
      @close="handleFloatingClose"
    />

    <!-- Standard Catalog Datalists for Academic Qualifications -->
    <datalist id="fieldsOfStudyList">
      <option value="Accounting" />
      <option value="Finance" />
      <option value="Human Resource Management" />
      <option value="Computer Science & Software Engineering" />
      <option value="Information Technology" />
      <option value="Business Administration" />
      <option value="Economics" />
      <option value="Marketing & Sales Management" />
      <option value="Supply Chain & Logistics" />
      <option value="Electrical Engineering" />
      <option value="Mechanical Engineering" />
      <option value="Civil Engineering" />
      <option value="Law / Legal Studies" />
      <option value="Public Administration" />
      <option value="Statistics & Data Analytics" />
    </datalist>

    <datalist id="institutionsList">
      <option value="Addis Ababa University (AAU)" />
      <option value="Bahir Dar University (BDU)" />
      <option value="Hawassa University" />
      <option value="Jimma University" />
      <option value="Mekelle University" />
      <option value="Adama Science and Technology University (ASTU)" />
      <option value="Addis Ababa Science and Technology University (AASTU)" />
      <option value="Admas University" />
      <option value="Unity University" />
      <option value="St. Mary's University" />
      <option value="Rift Valley University" />
      <option value="Entoto TVET College" />
      <option value="General Wingate TVET College" />
      <option value="Foreign / International University" />
    </datalist>

    <datalist id="certificationsList">
      <option value="ACCA (Association of Chartered Certified Accountants)" />
      <option value="CPA (Certified Public Accountant)" />
      <option value="PMP (Project Management Professional)" />
      <option value="CIA (Certified Internal Auditor)" />
      <option value="CFA (Chartered Financial Analyst)" />
      <option value="Cisco CCNA / CCNP" />
      <option value="AWS Certified Solutions Architect" />
      <option value="SHRM-CP / SHRM-SCP (HR Professional)" />
      <option value="Certified Supply Chain Professional (CSCP)" />
      <option value="Professional Food Handler Certification" />
      <option value="Certified Procurement Specialist" />
    </datalist>

    <datalist id="certInstitutionsList">
      <option value="ACCA Global" />
      <option value="AABE (Accounting and Auditing Board of Ethiopia)" />
      <option value="Project Management Institute (PMI)" />
      <option value="Institute of Internal Auditors (IIA)" />
      <option value="Cisco Systems" />
      <option value="Amazon Web Services (AWS)" />
      <option value="Ethiopian Management Institute (EMI)" />
      <option value="Federal Public Procurement Authority (FPPA)" />
      <option value="Addis Ababa Food and Drug Authority" />
    </datalist>

    <datalist id="skillsCatalogList">
      <option value="IFRS Reporting & Financial Accounting" />
      <option value="Peachtree / Sage 50 Accounting" />
      <option value="Point of Sale (POS) Operation" />
      <option value="Cash Management & Daily Reconciliation" />
      <option value="Cost Accounting & Budgeting" />
      <option value="Tax Compliance & Withholding" />
      <option value="Procurement Negotiation" />
      <option value="Supply Chain & Inventory Management" />
      <option value="Warehouse Management & Stock Auditing" />
      <option value="Forklift Operation & Material Handling" />
      <option value="Food Safety & Hygiene Compliance" />
      <option value="Food Handler Technique & Prep" />
      <option value="Barista & Beverage Crafting" />
      <option value="Customer Service & Front Desk Operations" />
      <option value="Housekeeping & Facility Upkeep" />
      <option value="Data Entry & Documentation Integrity" />
      <option value="Labour Law & Employee Relations" />
      <option value="Payroll Processing & Statutory Remittance" />
      <option value="Talent Acquisition & Sourcing" />
      <option value="ERP System Administration & SQL" />
      <option value="Full-Stack Software Development" />
      <option value="Network Infrastructure & Security" />
    </datalist>

    <datalist id="languagesCatalogList">
      <option value="Amharic" />
      <option value="Afaan Oromo" />
      <option value="Tigrinya" />
      <option value="Somali" />
      <option value="Sidama" />
      <option value="Wolaytta" />
      <option value="English" />
      <option value="French" />
      <option value="Arabic" />
      <option value="Mandarin Chinese" />
      <option value="German" />
      <option value="Italian" />
    </datalist>
  </div>
</template>

<style scoped>
/* â”€â”€â”€ Page Container & Header â”€â”€â”€ */
.employee-create-page {
  padding: 0;
  min-height: calc(100vh - 60px);
  font-family: inherit;
}

.create-header-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 12px;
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
  transition: color 0.15s ease;
}
.bc-home-icon:hover {
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.bc-sep {
  color: var(--alias-color-text-tertiary, #a1a1a1);
}

.bc-link {
  color: var(--alias-color-text-tertiary, #737373);
  text-decoration: none;
  font-weight: 400;
  transition: color 0.15s ease;
}
.bc-link:hover {
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.bc-current {
  color: var(--alias-color-text-secondary, #404040);
  font-weight: 500;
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
  width: 38px;
  height: 38px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--alias-color-background-surface-elevated, #ffffff);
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
  height: 38px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0 16px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  cursor: pointer;
  transition: all 0.15s ease;
}
.btn-clear-action:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
  border-color: var(--alias-color-border-primary, #d4d4d4);
}

.btn-save-action {
  height: 38px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0 24px;
  background: var(--alias-color-background-brand-blue, #0b529c);
  border: none;
  border-radius: 8px;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: #ffffff;
  cursor: pointer;
  transition: background-color 0.15s ease;
}
.btn-save-action:hover {
  background-color: var(--alias-color-background-brand-blue-hover, #0d457f);
}

.create-tabs-wrapper {
  margin-bottom: 16px;
}

/* â”€â”€â”€ Clean Card & Accordion Standards â”€â”€â”€ */
.tab-content-container {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.clean-card {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
  overflow: hidden;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.02);
}

.master-party-card {
  padding: 24px;
}

.card-accordion-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 16px 22px;
  cursor: pointer;
  user-select: none;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  transition: background-color 0.15s ease;
}
.card-accordion-header:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.header-chevron {
  color: var(--alias-color-text-tertiary, #737373);
  flex-shrink: 0;
}

.card-accordion-divider {
  height: 1px;
  background-color: var(--alias-color-background-hover, #f5f5f5);
  width: 100%;
}

.card-accordion-body {
  padding: 20px 24px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
}

.card-plain-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  margin-bottom: 4px;
}

.card-plain-desc {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  margin-bottom: 16px;
  line-height: 1.4;
}

.sub-section-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  margin-bottom: 2px;
}

.sub-section-desc {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  margin-bottom: 10px;
}

/* â”€â”€â”€ Master Card Specifics (Avatar, ID, Subtitle) â”€â”€â”€ */
.avatar-photo-row {
  display: flex;
  align-items: center;
  gap: 18px;
  margin-bottom: 22px;
}

.avatar-circle-box {
  width: 90px;
  height: 90px;
  border-radius: 50%;
  background-color: var(--alias-color-background-hover, #f5f5f5);
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  flex-shrink: 0;
}

.avatar-circle-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.no-media-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

.no-media-icon {
  color: var(--alias-color-text-tertiary, #a1a1a1);
}

.no-media-text {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #a1a1a1);
  margin-top: 3px;
  font-weight: 500;
}

.avatar-meta-col {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
}

.hidden-file-input {
  display: none;
}

.btn-upload-photo {
  height: 34px;
  padding: 0 14px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  cursor: pointer;
  transition: all 0.15s ease;
}
.btn-upload-photo:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
  border-color: var(--alias-color-border-primary, #d4d4d4);
}

.avatar-advice-text {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  line-height: 1.4;
}

/* National ID Verification Row */
.national-id-row {
  margin-bottom: 20px;
}

.national-id-input-group {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 4px;
}

.id-input-wrap {
  width: 320px;
  flex: none;
}

.standard-text-input {
  width: 100%;
  height: 38px;
  padding: 0 12px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  outline: none;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}
.standard-text-input:focus {
  border-color: var(--alias-color-background-brand-blue, #0b529c);
  box-shadow: 0 0 0 3px rgba(11, 82, 156, 0.08);
}

.disabled-input {
  background-color: var(--alias-color-background-primary, #fafafa);
  color: var(--alias-color-text-tertiary, #a1a1a1);
  cursor: not-allowed;
}

.btn-verify-id {
  height: 38px;
  padding: 0 18px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s ease;
}
.btn-verify-id:hover:not(:disabled) {
  background-color: var(--alias-color-background-primary, #fafafa);
  border-color: var(--alias-color-border-primary, #d4d4d4);
}
.btn-verify-id:disabled {
  opacity: 0.6;
  cursor: not-allowed;
  color: var(--alias-color-text-tertiary, #a1a1a1);
}

.id-verified-subtext {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-success, #007a55);
  margin-top: 4px;
  font-weight: 500;
}

.section-subtitle {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  margin-bottom: 12px;
}

/* â”€â”€â”€ Form Control Elements â”€â”€â”€ */
.form-field-wrap {
  display: flex;
  flex-direction: column;
  gap: 3px;
  width: 100%;
}

.field-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  user-select: none;
  display: inline-flex;
  align-items: center;
  line-height: 1.2;
}

.required-asterisk {
  color: var(--alias-color-text-error, #e7000b);
  margin-left: 2px;
}

/* QMT 3345:3184 Leading Dropdown Input (Phone) */
.qmt-leading-dropdown-input {
  display: flex;
  align-items: center;
  height: 38px;
  border: 1px solid var(--alias-color-border-primary, #d4d4d4);
  border-radius: 8px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  overflow: hidden;
  box-shadow: 0 1px 2px 0 var(--qmt-color-shadow-faint, rgba(10, 13, 18, 0.05));
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}
.qmt-leading-dropdown-input:focus-within {
  border-color: var(--alias-color-border-brand, #83bff6);
  box-shadow: 0 0 0 4px var(--qmt-color-focus-ring-brand, #e1eefd), 0 1px 2px 0 rgba(10, 13, 18, 0.05);
}

.leading-dropdown-select {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 0 12px;
  height: 100%;
  border-right: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background: var(--alias-color-background-primary, #fafafa);
  color: var(--alias-color-text-secondary, #404040);
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  user-select: none;
  cursor: pointer;
  flex-shrink: 0;
}
.leading-chevron {
  color: var(--alias-color-text-tertiary, #737373);
}

.leading-text-input {
  flex: 1;
  height: 100%;
  border: none;
  outline: none;
  padding: 0 12px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  background: transparent;
  font-family: inherit;
}
.leading-text-input::placeholder {
  color: var(--alias-color-text-tertiary, #737373);
}

.trailing-help-wrap {
  display: inline-flex;
  align-items: center;
  padding-right: 12px;
  cursor: help;
  flex-shrink: 0;
}

/* Composite Date Input */
.date-composite-input {
  display: flex;
  align-items: center;
  height: 38px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  padding: 0 10px;
  position: relative;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}
.date-composite-input:focus-within {
  border-color: var(--alias-color-background-brand-blue, #0b529c);
  box-shadow: 0 0 0 3px rgba(11, 82, 156, 0.08);
}

.date-cal-icon {
  color: var(--alias-color-text-tertiary, #a1a1a1);
  flex-shrink: 0;
  margin-right: 6px;
}

.date-field-inner {
  flex: 1;
  height: 100%;
  border: none;
  outline: none;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  background: transparent;
}

.gc-badge {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  color: var(--alias-color-text-tertiary, #737373);
  background: var(--alias-color-background-hover, #f5f5f5);
  padding: 2px 6px;
  border-radius: 4px;
  user-select: none;
}

/* â”€â”€â”€ Form Grids â”€â”€â”€ */
.form-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: var(--alias-spacing-2xl, 20px) var(--alias-spacing-xl, 16px);
}

.form-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: var(--alias-spacing-2xl, 20px) var(--alias-spacing-xl, 16px);
}

.form-grid-4 {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: var(--alias-spacing-2xl, 20px) var(--alias-spacing-xl, 16px);
}

/* â”€â”€â”€ Card Internal Row Divider â”€â”€â”€ */
.card-row-divider {
  height: 1px;
  background-color: var(--alias-color-background-hover, #f5f5f5);
  margin: 16px 0;
  width: 100%;
}

.child-sub-section {
  margin-top: 6px;
}

.child-sub-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.child-sub-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  margin: 0 0 2px 0;
}

.child-sub-desc {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  margin: 0;
}

/* â”€â”€â”€ Scanned Signature & Digital Draw Canvas â”€â”€â”€ */
.scanned-sig-wrapper {
  max-width: 540px;
}

.sig-mode-switch {
  display: flex;
  align-items: center;
  gap: 4px;
  background-color: var(--alias-color-background-hover, #f5f5f5);
  padding: 3px;
  border-radius: 8px;
}

.sig-tab-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
  border-radius: 6px;
  border: none;
  background: transparent;
  cursor: pointer;
  transition: all 0.15s ease;
}

.sig-tab-btn:hover {
  color: var(--alias-color-text-secondary, #404040);
}

.sig-tab-btn.active {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  color: var(--alias-color-text-brand-primary, #0b529c);
  font-weight: 600;
  box-shadow: 0 1px 2px rgba(0,0,0,0.05);
}

.sig-draw-container {
  margin-top: 4px;
}

.sig-canvas-wrapper {
  border: 1px solid var(--alias-color-border-primary, #d4d4d4);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border-radius: 8px;
  box-shadow: inset 0 1px 2px rgba(0,0,0,0.03);
  position: relative;
  overflow: hidden;
}

.sig-canvas {
  display: block;
  width: 100%;
  height: 130px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  cursor: crosshair;
}

.btn-adopt-sig {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  background-color: var(--alias-color-background-brand-blue, #0b529c);
  color: #ffffff;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  padding: 6px 12px;
  border-radius: 8px;
  border: none;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.btn-adopt-sig:hover {
  background-color: var(--alias-color-background-brand-blue-hover, #0d457f);
}

.btn-secondary-sm {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-tertiary, #737373);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  padding: 6px 12px;
  border-radius: 8px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-secondary-sm:hover {
  background-color: var(--alias-color-background-tertiary, #e5e5e5);
  color: var(--alias-color-text-secondary, #404040);
}

.date-composite-disabled {
  display: flex;
  align-items: center;
  height: 38px;
  padding: 0 12px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px dashed var(--alias-color-border-primary, #d4d4d4);
  border-radius: 8px;
  margin-top: 4px;
}

.scanned-sig-dropzone {
  border: 1px dashed var(--alias-color-border-primary, #d4d4d4);
  background-color: var(--alias-color-background-primary, #fafafa);
  border-radius: 8px;
  padding: 16px 20px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  cursor: pointer;
  transition: all 0.15s ease;
  min-height: 90px;
  margin-top: 4px;
}
.scanned-sig-dropzone:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  border-color: var(--alias-color-border-primary, #d4d4d4);
}

.sig-empty-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.sig-upload-icon {
  color: var(--alias-color-text-tertiary, #737373);
  margin-bottom: 2px;
}

.sig-upload-text {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
}

.sig-upload-subtext {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.sig-preview-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.sig-preview-img {
  max-height: 52px;
  object-fit: contain;
}

.sig-replace-link {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-brand-primary, #0b529c);
  font-weight: 500;
}

/* â”€â”€â”€ WYSIWYG Rich Text Box â”€â”€â”€ */
.wysiwyg-editor-box {
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  overflow: hidden;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  margin-top: 4px;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}
.wysiwyg-editor-box:focus-within {
  border-color: var(--alias-color-background-brand-blue, #0b529c);
  box-shadow: 0 0 0 3px rgba(11, 82, 156, 0.08);
}

.wysiwyg-toolbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
  padding: 6px 10px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.toolbar-select {
  height: 26px;
  padding: 0 6px;
  font-size: var(--qmt-font-size-xs, 11px);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 4px;
  color: var(--alias-color-text-secondary, #404040);
  background: var(--alias-color-background-surface-elevated, #ffffff);
  outline: none;
}

.toolbar-divider {
  width: 1px;
  height: 18px;
  background-color: var(--alias-color-background-tertiary, #e5e5e5);
  margin: 0 4px;
}

.tb-btn {
  height: 26px;
  width: 26px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
  border: none;
  background: transparent;
  color: var(--alias-color-text-tertiary, #737373);
  cursor: pointer;
  font-size: var(--qmt-font-size-xs, 11px);
  transition: all 0.1s ease;
}
.tb-btn:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-secondary, #404040);
}

.toolbar-spacer {
  flex: 1;
}

.wysiwyg-textarea {
  width: 100%;
  min-height: 140px;
  padding: 12px;
  border: none;
  outline: none;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  font-family: inherit;
  resize: vertical;
}

.wysiwyg-status-bar {
  padding: 6px 12px;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

/* â”€â”€â”€ Compensation Callout & Helper (Bullet style matching Screenshot 1) â”€â”€â”€ */
.gross-package-callout {
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 10px;
  padding: 16px 20px;
  max-width: 440px;
  margin-top: 18px;
}

.gross-package-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  margin-bottom: 4px;
}

.gross-package-val {
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.grade-benchmark-note-clean {
  margin-top: 16px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.benchmark-line-main {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.benchmark-line-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

/* â”€â”€â”€ Child Sub-Table Standards â”€â”€â”€ */
.child-table-wrapper {
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  overflow: hidden;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  margin-top: 6px;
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
  width: 48px;
  text-align: center;
}

.child-th-col-icon {
  width: 48px;
  text-align: center;
}

.col-icon-svg {
  color: var(--alias-color-text-tertiary, #a1a1a1);
  margin: 0 auto;
}

.child-td-empty {
  padding: 34px 16px;
  text-align: center;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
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

.child-td-check {
  width: 44px;
  text-align: center;
}

.child-td-no {
  width: 48px;
  text-align: center;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.child-td-col-icon {
  width: 48px;
  text-align: center;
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

.table-checkbox:checked:hover:not(:disabled) {
  background-color: var(--alias-color-background-brand-blue-hover, #0d457f);
  border-color: var(--alias-color-background-brand-blue-hover, #0d457f);
}

.table-checkbox:indeterminate {
  background-color: var(--alias-color-background-brand-blue, #0b529c);
  border-color: var(--alias-color-background-brand-blue, #0b529c);
  background-image: url("data:image/svg+xml,%3csvg viewBox='0 0 16 16' fill='none' stroke='white' stroke-width='2.6' stroke-linecap='round' stroke-linejoin='round' xmlns='http://www.w3.org/2000/svg'%3e%3cline x1='3.5' y1='8' x2='12.5' y2='8'/%3e%3c/svg%3e");
  background-position: center;
  background-repeat: no-repeat;
  background-size: 75% 75%;
}

.table-checkbox:active:not(:disabled) {
  transform: scale(0.94);
}

.table-checkbox:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  border-color: var(--alias-color-border-subtle, #e5e5e5);
  background-color: var(--alias-color-background-hover, #f5f5f5);
}

.child-inline-input {
  width: 100%;
  height: 30px;
  border: 1px solid transparent;
  border-radius: 4px;
  padding: 0 8px;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-secondary, #404040);
  background: transparent;
  outline: none;
  transition: all 0.15s ease;
}
.child-inline-input:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
  border-color: var(--alias-color-border-subtle, #e5e5e5);
}
.child-inline-input:focus {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border-color: var(--alias-color-background-brand-blue, #0b529c);
  box-shadow: 0 0 0 2px rgba(11, 82, 156, 0.08);
}

.inline-location-cell {
  display: flex;
  align-items: center;
  gap: 4px;
  width: 100%;
}

.location-input {
  flex: 1;
  min-width: 0;
}

.btn-inline-location-picker {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 4px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--alias-color-text-brand-primary, #0b529c);
  cursor: pointer;
  padding: 0;
  transition: all 0.15s ease;
  flex-shrink: 0;
}
.btn-inline-location-picker:hover {
  background: rgba(11, 82, 156, 0.08);
  border-color: rgba(11, 82, 156, 0.2);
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

.btn-row-expand {
  border: none;
  background: transparent;
  color: var(--alias-color-text-tertiary, #737373);
  cursor: pointer;
  padding: 4px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
  transition: all 0.15s ease;
}
.btn-row-expand:hover {
  color: var(--alias-color-text-secondary, #404040);
  background-color: var(--alias-color-background-hover, #f5f5f5);
}

.col-icon-solid {
  color: var(--alias-color-text-tertiary, #737373);
  margin: 0 auto;
  display: block;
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
  margin-top: 10px;
  transition: all 0.15s ease;
}
.btn-add-row:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
  border-color: var(--alias-color-border-primary, #d4d4d4);
}

/* â”€â”€â”€ Address Cards Repeater (Matching User Settled Design) â”€â”€â”€ */
.address-section-body {
  padding: 20px 24px 24px;
}

.address-cards-stack {
  display: flex;
  flex-direction: column;
  gap: 18px;
  margin-bottom: 18px;
}

.address-item-card {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  padding: 22px 24px;
  box-shadow: 0 1px 3px 0 rgba(0, 0, 0, 0.02);
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.address-item-card:hover {
  border-color: var(--alias-color-border-primary, #d4d4d4);
}

.address-card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20px;
}

.address-card-badge {
  display: inline-flex;
  align-items: center;
  padding: 3px 12px;
  background-color: var(--alias-color-background-info-subtle, #dff2fe);
  color: var(--alias-color-text-info, #0069a8);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  border-radius: 9999px;
  letter-spacing: 0;
}

.btn-delete-address-card {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 6px;
  border: none;
  background: transparent;
  color: var(--alias-color-text-tertiary, #a1a1a1);
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-delete-address-card:hover {
  color: var(--alias-color-icon-error, #e7000b);
  background-color: var(--alias-color-background-error-subtle, #ffe2e2);
}

.address-form-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 16px;
}

@media (max-width: 768px) {
  .address-form-grid {
    grid-template-columns: 1fr;
  }
}

.address-form-group {
  display: flex;
  flex-direction: column;
}

.address-field-label {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  margin-bottom: 6px;
}

.address-field-select {
  height: 38px;
  padding: 0 12px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  outline: none;
  cursor: pointer;
  transition: all 0.15s ease;
}

.address-field-select:focus {
  border-color: var(--alias-color-background-brand-blue, #0b529c);
  box-shadow: 0 0 0 3px rgba(11, 82, 156, 0.08);
}

.address-field-input {
  height: 38px;
  padding: 0 12px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  outline: none;
  transition: all 0.15s ease;
}

.address-field-input:focus {
  border-color: var(--alias-color-background-brand-blue, #0b529c);
  box-shadow: 0 0 0 3px rgba(11, 82, 156, 0.08);
}

.address-field-hint {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  margin-top: 4px;
  line-height: 1.4;
}

.address-primary-row {
  margin-top: 12px;
  padding-top: 4px;
}

.address-empty-state {
  padding: 24px;
  text-align: center;
  background: var(--alias-color-background-primary, #fafafa);
  border: 1px dashed var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 10px;
  margin-bottom: 16px;
}

.btn-add-address-card {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 36px;
  padding: 0 16px;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-add-address-card:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
  border-color: var(--alias-color-border-primary, #d4d4d4);
}

.table-section-desc {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  line-height: 1.45;
  margin-bottom: 12px;
}

.field-hint-text {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  line-height: 1.45;
  margin-top: 4px;
}

/* â”€â”€â”€ Special Provisions & Safeguards Tiles â”€â”€â”€ */
.safeguard-card-tile {
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  padding: 16px 20px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  margin-bottom: 14px;
  transition: border-color 0.15s ease;
}
.safeguard-card-tile:last-child {
  margin-bottom: 0;
}
.safeguard-card-tile.is-active {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border-color: var(--alias-color-border-primary, #d4d4d4);
}

.safeguard-tile-header {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  cursor: pointer;
  user-select: none;
}

.safeguard-checkbox-custom {
  margin-top: 3px;
  width: 16px;
  height: 16px;
  border-radius: 4px;
  accent-color: var(--alias-color-background-brand-blue, #0b529c);
  cursor: pointer;
}

.safeguard-tile-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.safeguard-tile-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.safeguard-tile-desc {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  line-height: 1.4;
}

.safeguard-expanded-body {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.exemption-chips-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.exemption-rule-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 14px;
  border-radius: 8px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  cursor: pointer;
  user-select: none;
  transition: all 0.15s ease;
}

.exemption-rule-chip:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  border-color: var(--alias-color-border-primary, #d4d4d4);
}

.exemption-rule-chip.is-selected {
  background-color: var(--alias-color-background-brand-blue, #0b529c);
  color: #ffffff;
  border-color: var(--alias-color-background-brand-blue, #0b529c);
}

.chip-check {
  color: #ffffff;
}

/* Ensure inputs inside active safeguard tile are white */
.safeguard-card-tile :deep(.form-input),
.safeguard-card-tile :deep(.form-select),
.safeguard-card-tile .date-composite-input,
.safeguard-card-tile .wysiwyg-editor-box,
.safeguard-card-tile .compact-upload-bar,
.safeguard-card-tile .number-spinner-col {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
}

/* â”€â”€â”€ Compact Upload Bar System (Sleek, Small & Minimalist) â”€â”€â”€ */
.compact-upload-wrapper {
  display: flex;
  flex-direction: column;
  gap: 3px;
  width: 100%;
}

.compact-upload-bar {
  border: 1px dashed var(--alias-color-border-primary, #d4d4d4);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border-radius: 8px;
  padding: 6px 14px;
  min-height: 40px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  cursor: pointer;
  transition: all 0.15s ease;
}
.compact-upload-bar:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
  border-color: var(--alias-color-border-primary, #d4d4d4);
}

.compact-upload-prompt {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  gap: 12px;
}

.compact-cloud-icon {
  color: var(--alias-color-text-brand-primary, #0b529c);
  flex-shrink: 0;
}

.compact-prompt-text {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.compact-link {
  color: var(--alias-color-text-brand-primary, #0b529c);
  font-weight: 500;
}

.compact-format-tag {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #a1a1a1);
  background: var(--alias-color-background-hover, #f5f5f5);
  padding: 2px 7px;
  border-radius: 4px;
  margin-left: 6px;
  font-weight: 500;
}

.compact-browse-pill {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  background-color: var(--alias-color-background-hover, #f5f5f5);
  padding: 3px 10px;
  border-radius: 6px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  flex-shrink: 0;
  transition: background-color 0.15s ease;
}
.compact-upload-bar:hover .compact-browse-pill {
  background-color: var(--alias-color-background-tertiary, #e5e5e5);
}

.compact-upload-attached {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
}

.compact-attached-name {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  color: var(--alias-color-text-success, #007a55);
}

.compact-attached-thumb {
  height: 28px;
  max-width: 90px;
  object-fit: contain;
  border-radius: 4px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  padding: 1px 4px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  margin-left: 8px;
}

.compact-action-btn {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-brand-primary, #0b529c);
  background: transparent;
  border: none;
  cursor: pointer;
  padding: 2px 6px;
  text-decoration: underline;
}
.compact-action-btn:hover {
  color: #0c65bd;
}

/* â”€â”€â”€ Expand Row Modal System (Matching Screenshot 2) â”€â”€â”€ */
.row-modal-overlay {
  position: fixed;
  inset: 0;
  z-index: 9999;
  background-color: rgba(15, 23, 42, 0.45);
  backdrop-filter: blur(2px);
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: var(--qmt-modal-top-offset, clamp(48px, 7vh, 72px)) 24px var(--qmt-modal-bottom-offset, 40px);
}

.row-modal-container {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border-radius: 16px;
  width: 100%;
  max-width: 760px;
  max-height: var(--qmt-modal-max-height, calc(100vh - 112px));
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  animation: modalFadeIn 0.15s ease-out;
}

@keyframes modalFadeIn {
  from {
    opacity: 0;
    transform: scale(0.97);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}

.row-modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20px 24px 16px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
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
  color: var(--alias-color-text-tertiary, #737373);
  cursor: pointer;
  padding: 6px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s ease;
}
.btn-modal-close:hover {
  color: var(--alias-color-text-secondary, #404040);
  background-color: var(--alias-color-background-hover, #f5f5f5);
}

.row-modal-body {
  padding: 8px 24px 24px;
  overflow-y: auto;
  flex: 1;
}

.modal-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.modal-form-group {
  display: flex;
  flex-direction: column;
}

.modal-form-group.col-span-2 {
  grid-column: span 2 / span 2;
}

.modal-form-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  margin-bottom: 4px;
}

.modal-form-hint {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  line-height: 1.45;
  margin-top: 4px;
}

.modal-form-input {
  height: 38px;
  padding: 0 12px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  outline: none;
  transition: all 0.15s ease;
}
.modal-form-input:focus {
  border-color: var(--alias-color-background-brand-blue, #0b529c);
  box-shadow: 0 0 0 3px rgba(11, 82, 156, 0.08);
}

.modal-form-select {
  height: 38px;
  padding: 0 12px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  outline: none;
  cursor: pointer;
  transition: all 0.15s ease;
}
.modal-form-select:focus {
  border-color: var(--alias-color-background-brand-blue, #0b529c);
  box-shadow: 0 0 0 3px rgba(11, 82, 156, 0.08);
}

.modal-form-textarea {
  padding: 8px 12px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  outline: none;
  resize: vertical;
  min-height: 72px;
  font-family: inherit;
  transition: all 0.15s ease;
}
.modal-form-textarea:focus {
  border-color: var(--alias-color-background-brand-blue, #0b529c);
  box-shadow: 0 0 0 3px rgba(11, 82, 156, 0.08);
}

.modal-form-help {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  margin-top: 4px;
}

/* â”€â”€â”€ Exact Geographic Location Picker Card â”€â”€â”€ */
.location-picker-card {
  background: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 10px;
  padding: 14px 16px;
  margin-bottom: 2px;
}

.location-picker-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 12px;
  margin-bottom: 14px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.location-header-title {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.location-pin-icon {
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.location-breadcrumb-badge {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 3px 10px;
  background: rgba(11, 82, 156, 0.08);
  border-radius: 6px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-brand-primary, #0b529c);
  max-width: 65%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.breadcrumb-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--alias-color-background-brand-blue, #0b529c);
  flex-shrink: 0;
}

.breadcrumb-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.location-picker-body {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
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

/* â”€â”€â”€ Standalone Form Checkbox Item (Matches Component Pattern) â”€â”€â”€ */
.field-checkbox-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  max-width: 50%;
  cursor: pointer;
  user-select: none;
}

.custom-squircle-check {
  margin-top: 2px;
  width: 17px;
  height: 17px;
  border-radius: 5px;
  border: 1.5px solid var(--alias-color-border-primary, #d4d4d4);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  cursor: pointer;
  flex-shrink: 0;
  appearance: none;
  -webkit-appearance: none;
  display: grid;
  place-content: center;
  transition: all 0.15s ease;
}

.custom-squircle-check:hover:not(:checked):not(:disabled) {
  border-color: var(--alias-color-border-primary, #d4d4d4);
  background-color: var(--alias-color-background-primary, #fafafa);
}

.custom-squircle-check:checked {
  background-color: var(--alias-color-background-brand-blue, #0b529c);
  border-color: var(--alias-color-background-brand-blue, #0b529c);
  background-image: url("data:image/svg+xml,%3csvg viewBox='0 0 16 16' fill='none' stroke='white' stroke-width='2.6' stroke-linecap='round' stroke-linejoin='round' xmlns='http://www.w3.org/2000/svg'%3e%3cpolyline points='3.5 8.5 6.5 11.5 12.5 5.5'/%3e%3c/svg%3e");
  background-position: center;
  background-repeat: no-repeat;
  background-size: 75% 75%;
}

.custom-squircle-check:checked:hover:not(:disabled) {
  background-color: var(--alias-color-background-brand-blue-hover, #0d457f);
  border-color: var(--alias-color-background-brand-blue-hover, #0d457f);
}

.custom-squircle-check:active:not(:disabled) {
  transform: scale(0.94);
}

.field-checkbox-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  cursor: pointer;
}

.field-checkbox-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  line-height: 1.35;
}

.field-checkbox-desc {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  line-height: 1.45;
}

/* â”€â”€â”€ Dynamic Position Guarantee Requirement Alerts & Badges â”€â”€â”€ */
.tile-guarantee-badge {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  color: var(--alias-color-text-warning, #bb4d00);
  background-color: var(--alias-color-background-warning-subtle, #fef3c6);
  border: 1px solid var(--alias-color-border-warning, #ffd230);
  padding: 1px 7px;
  border-radius: 4px;
}

.guarantee-requirement-banner {
  display: flex;
  gap: 12px;
  padding: 12px 16px;
  background-color: var(--alias-color-background-warning-surface, #fffbeb);
  border: 1px solid var(--alias-color-border-warning, #ffd230);
  border-radius: 8px;
}
.banner-icon-col {
  flex-shrink: 0;
  margin-top: 1px;
}
.banner-body {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
}
.banner-top-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
}
.banner-title-group {
  display: flex;
  align-items: center;
  gap: 8px;
}
.banner-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-warning, #bb4d00);
}
.banner-role-tag {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  background-color: var(--alias-color-background-warning-subtle, #fef3c6);
  color: var(--alias-color-text-warning, #bb4d00);
  padding: 1px 8px;
  border-radius: 5px;
  border: 1px solid var(--alias-color-border-warning, #ffd230);
}
.banner-amount-badge {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 700;
  color: var(--alias-color-text-warning, #bb4d00);
  background: var(--alias-color-background-surface-elevated, #ffffff);
  padding: 2px 10px;
  border-radius: 6px;
  border: 1px solid var(--alias-color-border-warning, #ffd230);
}
.banner-reason {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-warning, #bb4d00);
  line-height: 1.4;
  margin: 0;
}
.banner-footer-row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 4px;
}
.banner-apply-btn {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  background-color: #b45309;
  color: #ffffff;
  padding: 4px 12px;
  border-radius: 6px;
  border: none;
  cursor: pointer;
  transition: background-color 0.15s ease;
}
.banner-apply-btn:hover {
  background-color: #92400e;
}
.guarantee-optional-banner {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 14px;
  background-color: var(--alias-color-background-info-surface, #f0f9ff);
  border: 1px solid var(--alias-color-border-info, #74d4ff);
  border-radius: 8px;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-info, #0069a8);
}

@media (max-width: 768px) {
  .form-grid-2,
  .form-grid-3,
  .form-grid-4,
  .modal-grid-2,
  .location-picker-body {
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
  }

  .modal-form-group.col-span-2 {
    grid-column: 1 / -1;
  }

  .field-checkbox-item {
    max-width: 100%;
  }

  .location-picker-header {
    flex-wrap: wrap;
    gap: 8px;
  }

  .location-breadcrumb-badge {
    max-width: 100%;
  }
}
</style>
