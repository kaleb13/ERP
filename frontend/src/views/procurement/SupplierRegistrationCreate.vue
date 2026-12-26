<!--
  ══════════════════════════════════════════════════════════════════════════════
  HALETA ERP ARCHITECTURAL SPECIFICATION — UNIFIED SUPPLIER ONBOARDING FORM:
  1. SCHEMA RELATIONAL INTEGRITY (procurement-v4.sql #3):
     One unified tabular onboarding form (mirroring EmployeeCreate.vue) so the
     officer enters all onboarding data in one place for one single approval:
     - Tab 1: Registration Details (SupplierRegistration — 3 collapsible cards)
     - Tab 2: Requested Categories (SupplierRegistrationCategory via <DynamicSubTable />)
     - Tab 3: Compliance Documents (SupplierQualificationDocument via <DynamicSubTable />)
     - Tab 4: Portal Users (SupplierUser linked to Common Module User / UserDetail)
  2. DIRECT CREATE (Tier 3): > 5 required fields + 1:N child lines -> no QuickCreateModal.
  3. WORKFLOW CTA: status lookup includes `draft` -> primary action is "Submit";
     "Save as Draft" lives in the 3-dot menu left of "Clear Form".
  4. ZERO status / state / approver controls, zero text-input placeholders,
     select placeholders use "Select [core noun]".
  ══════════════════════════════════════════════════════════════════════════════
-->
<script setup lang="ts">
import { ref, computed, watch, onMounted, nextTick } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import {
  MoreVertical, Save, Building2,
  FileCheck, Users, ChevronDown, ChevronRight,
  Image as ImageIcon, Upload
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import BaseTabs, { type BaseTabItem } from '../../components/common/navigation/BaseTabs.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import DynamicSubTable, { type DynamicTableColumn } from '../../components/common/tables/DynamicSubTable.vue';
import UserEmailLookup from '../../components/common/forms/UserEmailLookup.vue';
import {
  composeFullName,
  coreUserGenderOptions,
  createCoreUser,
  findCoreUserByEmail,
  findCoreUserById,
  findCoreUserByPhone,
  formatCoreUserCode,
  normalizeEmail,
  normalizePhone,
  splitFullName,
  type CoreUserGender,
  type CoreUserRecord
} from '../../utils/coreUsersData';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import { fieldProblems, focusProblemTarget, rowTargets, useProblemChecklist, type ChecklistProblem } from '../../composables/useProblemChecklist';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';
import {
  getOpenChangeRequest, suppliersStore } from './supplierData';
import {
  supplierRegistrationsStore,
  supplierRegistrationCategoriesStore,
  supplierRegistrationDocumentsStore,
  supplierRegistrationPortalUsersStore,
  type SupplierRegistrationStatus,
  type SupplierBusinessType,
  type ProcurementOrigin,
  type SupplierDocumentType,
  businessTypeOptions,
  originOptions,
  entityOptions,
  fiscalYearOptions,
  currencyOptions,
  categoryOptions,
  supplierDocumentTypeOptions,
  generateRegistrationNumber,
  getRegistrationCategories,
  getRegistrationDocuments,
  getRegistrationPortalUsers
} from './supplierRegistrationData';
import {
  supplierKpiGroupsStore,
  getSupplierAssignedKpiGroup,
  setSupplierKpiGroup
} from './supplierPerformanceData';

const router = useRouter();
const route = useRoute();
const { toast } = useToast();

const isSupplierUpdateMode = computed(() => route.name === 'supplierUpdate');
const targetSupplierId = computed(() =>
  isSupplierUpdateMode.value && route.params.id ? Number(route.params.id) : null
);
const targetSupplier = computed(() =>
  targetSupplierId.value ? suppliersStore.value.find((s) => s.id === targetSupplierId.value) ?? null : null
);
const editingId = computed(() =>
  !isSupplierUpdateMode.value && route.params.id ? Number(route.params.id) : null
);
const isEditMode = computed(() => Boolean(editingId.value || isSupplierUpdateMode.value));
const isSaved = ref(false);
const isHydrating = ref(false);
const loadedStatus = ref<SupplierRegistrationStatus>('draft');
const isDraftState = computed(() => loadedStatus.value === 'draft');
const isBankOpen = ref(false);
const isQualificationOpen = ref(false);
const logoFileInput = ref<HTMLInputElement | null>(null);

const triggerLogoUpload = () => {
  logoFileInput.value?.click();
};

const handleLogoChange = (event: Event) => {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  if (!['image/jpeg', 'image/png'].includes(file.type)) {
    toast.error('Only JPG or PNG images are allowed.');
    return;
  }
  if (file.size > 10 * 1024 * 1024) {
    toast.error('Logo image must be smaller than 10MB.');
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    form.value.logo_url = String(reader.result || '');
  };
  reader.readAsDataURL(file);
};

const removeLogo = () => {
  form.value.logo_url = '';
  if (logoFileInput.value) logoFileInput.value.value = '';
};

// ─── Tabs (Primary capsule tabs; reactive count on all child sub-table tabs) ─
type TabId = 'details' | 'documents' | 'portal_users';
const activeTab = ref<TabId>('details');

const tabs = computed<BaseTabItem<TabId>[]>(() => [
  { id: 'details', label: isSupplierUpdateMode.value ? 'Supplier Details' : 'Registration Details', icon: Building2 },
  { id: 'documents', label: 'Qualification', icon: FileCheck, count: documentRows.value.length },
  { id: 'portal_users', label: 'Portal Users', icon: Users, count: portalUserRows.value.length }
]);

// ─── Tab 1: Form State (SupplierRegistration) ────────────────────────────────
interface RegistrationForm {
  logo_url: string;
  legal_name: string;
  trade_name: string;
  tin: string;
  vat_registration_number: string;
  business_license_number: string;
  business_type_lookup_value_id: SupplierBusinessType | '';
  origin_lookup_value_id: ProcurementOrigin | '';
  entity_id: string;
  fiscal_year_id: string;
  contact_person_name: string;
  email: string;
  phone: string;
  address: string;
  bank_name: string;
  bank_branch: string;
  bank_account_name: string;
  bank_account_number: string;
  qualified_from: string;
  qualified_to: string;
  maximum_order_value: number | '';
  currency_id: string;
  supplier_kpi_group_id: string;
}

const kpiGroupSelectOptions = computed(() => [
  { value: '', label: 'Entity Default KPI Group' },
  ...supplierKpiGroupsStore.value
    .filter((g) => g.state === 'active')
    .map((g) => ({
      value: String(g.id),
      label: `${g.name} (${g.code})${g.is_default ? ' — Default' : ''}`
    }))
]);

const createEmptyForm = (): RegistrationForm => ({
  logo_url: '',
  legal_name: '',
  trade_name: '',
  tin: '',
  vat_registration_number: '',
  business_license_number: '',
  business_type_lookup_value_id: '',
  origin_lookup_value_id: '',
  entity_id: '2',
  fiscal_year_id: '',
  contact_person_name: '',
  email: '',
  phone: '',
  address: '',
  bank_name: '',
  bank_branch: '',
  bank_account_name: '',
  bank_account_number: '',
  qualified_from: '',
  qualified_to: '',
  maximum_order_value: '',
  currency_id: 'ETB',
  supplier_kpi_group_id: ''
});

const form = ref<RegistrationForm>(createEmptyForm());

const fieldErrors = ref<Record<string, string>>({});

/** Identifies a new table row in the problem checklist until it has a saved `id`. */
let lastRowKey = 0;
const nextRowKey = () => `new-${++lastRowKey}`;

// ─── Requested Categories (SupplierRegistrationCategory, inline Tab 1) ───────
const selectedCategoryIds = ref<string[]>([]);
const existingCategoryMeta = new Map<string, { id?: number; is_approved: boolean | null }>();

const setSelectedCategories = (
  items: Array<{ procurement_category_id: string; id?: number; is_approved: boolean | null }>
) => {
  existingCategoryMeta.clear();
  const uniqueIds: string[] = [];
  for (const item of items) {
    if (!item.procurement_category_id || existingCategoryMeta.has(item.procurement_category_id)) continue;
    existingCategoryMeta.set(item.procurement_category_id, {
      id: item.id,
      is_approved: item.is_approved
    });
    uniqueIds.push(item.procurement_category_id);
  }
  selectedCategoryIds.value = uniqueIds;
};

// ─── Tab 3: Compliance Documents (SupplierQualificationDocument) ─────────────
interface DocumentRow {
  id?: number;
  row_key?: string;
  document_type_lookup_value_id: SupplierDocumentType | '';
  reference_number: string;
  issued_at: string;
  expires_at: string;
  is_mandatory: boolean;
  remarks: string;
}

const createDocumentRow = (): DocumentRow => ({
  row_key: nextRowKey(),
  document_type_lookup_value_id: '',
  reference_number: '',
  issued_at: '',
  expires_at: '',
  is_mandatory: true,
  remarks: ''
});

const documentRows = ref<DocumentRow[]>([]);

const documentColumns: DynamicTableColumn[] = [
  {
    key: 'document_type_lookup_value_id',
    label: 'Document Type',
    type: 'select',
    options: supplierDocumentTypeOptions,
    unique: true,
    placeholder: 'Select Document',
    minWidth: '220px'
  },
  {
    key: 'reference_number',
    label: 'Reference Number',
    type: 'text',
    minWidth: '180px'
  },
  {
    key: 'issued_at',
    label: 'Issued Date',
    type: 'date',
    minWidth: '150px'
  },
  {
    key: 'expires_at',
    label: 'Expiry Date',
    type: 'date',
    minWidth: '150px'
  },
  {
    key: 'is_mandatory',
    label: 'Mandatory',
    type: 'checkbox',
    minWidth: '130px'
  }
];

// ─── Tab 4: Portal Users (SupplierUser -> Common Module User / UserDetail) ───
interface PortalUserRow {
  id?: number;
  row_key?: string;
  portal_user_id: number | null;
  email: string;
  first_name: string;
  middle_name: string;
  last_name: string;
  full_name: string;
  phone: string;
  gender: CoreUserGender;
  birth_date: string;
  national_id: string;
  designation: string;
  is_primary_contact: boolean;
}

const createPortalUserRow = (isFirst = false): PortalUserRow => ({
  row_key: nextRowKey(),
  portal_user_id: null,
  email: '',
  first_name: '',
  middle_name: '',
  last_name: '',
  full_name: '',
  phone: '',
  gender: '',
  birth_date: '',
  national_id: '',
  designation: '',
  is_primary_contact: isFirst
});

const portalUserRows = ref<PortalUserRow[]>([]);
const portalUserValidationActive = ref(false);

const portalUserColumns: DynamicTableColumn[] = [
  {
    key: 'email',
    label: 'Portal Email',
    type: 'custom',
    minWidth: '250px',
    tooltipTitle: 'Portal Email',
    tooltipDesc: 'Search an existing User by email to autofill their profile, or enter a new email to create a User account.'
  },
  {
    key: 'full_name',
    label: 'Full Name',
    type: 'custom',
    minWidth: '190px'
  },
  {
    key: 'phone',
    label: 'Phone',
    type: 'custom',
    minWidth: '160px'
  },
  {
    key: 'designation',
    label: 'Designation',
    type: 'text',
    minWidth: '175px',
    tooltipTitle: 'Designation',
    tooltipDesc: 'Job title at the supplier organization (e.g., Sales Manager, Export Manager, Owner).'
  },
  {
    key: 'is_primary_contact',
    label: 'Primary',
    type: 'checkbox',
    minWidth: '110px'
  }
];

const isPortalRowEmpty = (row: PortalUserRow): boolean =>
  ![
    row.email,
    row.full_name,
    row.first_name,
    row.last_name,
    row.phone,
    row.designation
  ].some((val) => (val || '').trim().length > 0);

const getExcludedPortalUserIds = (currentIndex: number): number[] =>
  portalUserRows.value
    .filter((r, i) => i !== currentIndex && r.portal_user_id !== null)
    .map((r) => r.portal_user_id as number);

const onPortalUserSelected = (row: PortalUserRow, user: CoreUserRecord) => {
  row.portal_user_id = user.id;
  row.email = user.email;
  row.first_name = user.first_name;
  row.middle_name = user.middle_name;
  row.last_name = user.last_name;
  row.full_name = user.full_name;
  row.phone = user.phone;
  row.gender = user.gender;
  row.birth_date = user.birth_date;
  row.national_id = user.national_id;
};

const onPortalUserCleared = (row: PortalUserRow) => {
  row.portal_user_id = null;
  row.first_name = '';
  row.middle_name = '';
  row.last_name = '';
  row.full_name = '';
  row.phone = '';
  row.gender = '';
  row.birth_date = '';
  row.national_id = '';
};

const onPortalUserCreateNew = (row: PortalUserRow, email: string) => {
  row.portal_user_id = null;
  row.email = email.trim();
};

const onPortalFullNameInput = (row: PortalUserRow, value: string) => {
  row.full_name = value;
  const parts = splitFullName(value);
  row.first_name = parts.first_name;
  row.middle_name = parts.middle_name;
  row.last_name = parts.last_name;
};

const syncPortalFullNameFromParts = (row: PortalUserRow) => {
  row.full_name = composeFullName(row.first_name, row.middle_name, row.last_name);
};

const getPortalEmailHint = (row: PortalUserRow): string => {
  if (row.portal_user_id) {
    return `Linked to existing user ${formatCoreUserCode(row.portal_user_id)} — profile fields autofilled.`;
  }
  if (row.email.trim() && EMAIL_PATTERN.test(row.email.trim())) {
    const existing = findCoreUserByEmail(row.email);
    if (!existing) {
      return 'No existing user found — fill required fields below to create a new User account.';
    }
  }
  return 'Type an email to match an existing User, or enter a new email to create one.';
};

const getPortalEmailError = (row: PortalUserRow, index: number): string => {
  const email = (row.email || '').trim();
  const empty = isPortalRowEmpty(row);
  if (empty) return '';
  if (!email) {
    return portalUserValidationActive.value ? 'Email is required.' : '';
  }
  if (!EMAIL_PATTERN.test(email)) {
    return portalUserValidationActive.value ? 'Enter a valid email.' : '';
  }
  const norm = normalizeEmail(email);
  const dupIdx = portalUserRows.value.findIndex(
    (other, i) => i !== index && normalizeEmail(other.email) === norm
  );
  if (dupIdx >= 0) {
    return 'Duplicate email in this registration.';
  }
  if (!row.portal_user_id) {
    const existing = findCoreUserByEmail(email);
    if (existing) {
      return `Matches ${formatCoreUserCode(existing.id)} — select from dropdown.`;
    }
  }
  return '';
};

const getPortalNameError = (row: PortalUserRow): string => {
  if (row.portal_user_id || isPortalRowEmpty(row) || !portalUserValidationActive.value) return '';
  if (!row.first_name.trim()) return 'First name is required.';
  if (!row.last_name.trim()) return 'Last and first name required.';
  return '';
};

const getPortalFirstNameError = (row: PortalUserRow): string => {
  if (row.portal_user_id || isPortalRowEmpty(row) || !portalUserValidationActive.value) return '';
  return !row.first_name.trim() ? 'First name is required.' : '';
};

const getPortalLastNameError = (row: PortalUserRow): string => {
  if (row.portal_user_id || isPortalRowEmpty(row) || !portalUserValidationActive.value) return '';
  return !row.last_name.trim() ? 'Last name is required.' : '';
};

const getPortalPhoneError = (row: PortalUserRow, index: number): string => {
  if (row.portal_user_id || isPortalRowEmpty(row)) return '';
  const phone = (row.phone || '').trim();
  if (!phone) {
    return portalUserValidationActive.value ? 'Phone is required.' : '';
  }
  const norm = normalizePhone(phone);
  const dupIdx = portalUserRows.value.findIndex(
    (other, i) => i !== index && normalizePhone(other.phone) === norm
  );
  if (dupIdx >= 0) {
    return 'Duplicate phone in this registration.';
  }
  const existing = findCoreUserByPhone(phone);
  if (existing) {
    return `Phone belongs to ${formatCoreUserCode(existing.id)}.`;
  }
  return '';
};

// ─── Breadcrumbs ─────────────────────────────────────────────────────────────
const editingNumber = computed(
  () => supplierRegistrationsStore.value.find((r) => r.id === editingId.value)?.registration_number
);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => {
  if (isSupplierUpdateMode.value && targetSupplier.value) {
    return [
      { label: 'Supplier Hub', to: '/procurement/suppliers' },
      {
        label: `${targetSupplier.value.code} — ${targetSupplier.value.legal_name}`,
        to: `/procurement/suppliers/${targetSupplier.value.id}?tab=governance`
      },
      { label: 'Update Supplier' }
    ];
  }
  return [
    { label: 'Supplier Registrations', to: '/procurement/supplier-registrations' },
    { label: editingId.value ? `Edit ${editingNumber.value ?? 'Registration'}` : 'Create Registration' }
  ];
});

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  isHydrating,
  captureState: () => ({
    form: form.value,
    selectedCategoryIds: selectedCategoryIds.value,
    documentRows: documentRows.value,
    portalUserRows: portalUserRows.value
  }),
  restoreState: (snap) => {
    form.value = snap.form;
    selectedCategoryIds.value = snap.selectedCategoryIds;
    documentRows.value = snap.documentRows;
    portalUserRows.value = snap.portalUserRows;
  },
  onAfterUndo: () => {
    fieldErrors.value = {};
  }
});

watch(
  [form, selectedCategoryIds, documentRows, portalUserRows],
  () => {
    if (!isHydrating.value) isSaved.value = false;
  },
  { deep: true }
);

const hydrateFromSupplier = () => {
  const s = targetSupplier.value;
  if (!s) return;
  isHydrating.value = true;
  const bankParts = (s.bank_summary || '').split(/\s*(?:—|—)\s*/).map((p) => p.trim());
  const normalizedBiz = s.business_type.toLowerCase().replace(/[^a-z0-9]+/g, '_');
  const matchedBiz =
    businessTypeOptions.find((o) => o.value === normalizedBiz || o.label.toLowerCase() === s.business_type.toLowerCase())?.value ??
    'distributor';

  form.value = {
    logo_url: s.logo_url || '',
    legal_name: s.legal_name,
    trade_name: s.trade_name,
    tin: s.tin,
    vat_registration_number: s.vat_registration_number,
    business_license_number: s.documents.find((d) => d.document_type.toLowerCase().includes('trade'))?.reference_number ?? '',
    business_type_lookup_value_id: matchedBiz as SupplierBusinessType,
    origin_lookup_value_id: s.origin,
    entity_id: '2',
    fiscal_year_id: '',
    contact_person_name: s.contact_person,
    email: s.email,
    phone: s.phone,
    address: s.address,
    bank_name: bankParts[0] || '',
    bank_branch: '',
    bank_account_name: s.legal_name,
    bank_account_number: bankParts[1] || '',
    qualified_from: s.qualification.qualified_from || '',
    qualified_to: s.qualification.qualified_to || '',
    maximum_order_value: s.qualification.maximum_order_value ?? '',
    currency_id: s.qualification.currency_id || 'ETB',
    supplier_kpi_group_id: getSupplierAssignedKpiGroup(s.code)
      ? String(getSupplierAssignedKpiGroup(s.code)!.id)
      : ''
  };

  if (s.categories.length > 0) {
    setSelectedCategories(
      s.categories.map((c) => {
        const opt = categoryOptions.find(
          (o) =>
            o.label.toLowerCase().includes(c.category_name.toLowerCase()) ||
            o.label.toLowerCase().includes(c.category_code.toLowerCase())
        );
        return {
          id: c.id,
          procurement_category_id: opt?.value ?? categoryOptions[0]?.value ?? '',
          is_approved: c.status === 'active'
        };
      })
    );
  }

  if (s.documents.length > 0) {
    documentRows.value = s.documents.map((d) => {
      const norm = d.document_type.toLowerCase().replace(/[^a-z0-9]+/g, '_');
      const opt = supplierDocumentTypeOptions.find(
        (o) => o.value === norm || o.label.toLowerCase() === d.document_type.toLowerCase()
      );
      return {
        id: d.id,
        document_type_lookup_value_id: (opt?.value ?? 'trade_license') as SupplierDocumentType,
        reference_number: d.reference_number,
        issued_at: d.issued_at,
        expires_at: d.expires_at ?? '',
        is_mandatory: d.is_mandatory,
        remarks: ''
      };
    });
  }

  if (s.portal_users.length > 0) {
    portalUserRows.value = s.portal_users.map((u) => {
      const matched = findCoreUserByEmail(u.email);
      const split = splitFullName(u.full_name);
      return {
        id: u.id,
        portal_user_id: matched?.id ?? null,
        email: u.email,
        first_name: matched?.first_name ?? split.first_name,
        middle_name: matched?.middle_name ?? split.middle_name,
        last_name: matched?.last_name ?? split.last_name,
        full_name: matched?.full_name ?? u.full_name,
        phone: matched?.phone ?? u.phone ?? '',
        gender: matched?.gender ?? '',
        birth_date: matched?.birth_date ?? '',
        national_id: matched?.national_id ?? '',
        designation: u.designation,
        is_primary_contact: u.is_primary_contact
      };
    });
  }

  nextTick(() => {
    isSaved.value = true;
    captureBaseline();
    isHydrating.value = false;
  });
};

// ─── Hydration (edit / supplier update mode) ─────────────────────────────────
onMounted(() => {
  if (isSupplierUpdateMode.value) {
    hydrateFromSupplier();
    return;
  }
  if (!editingId.value) return;
  const existing = supplierRegistrationsStore.value.find((r) => r.id === editingId.value);
  if (!existing) return;
  isHydrating.value = true;

  form.value = {
    logo_url: existing.logo_url || '',
    legal_name: existing.legal_name,
    trade_name: existing.trade_name,
    tin: existing.tin,
    vat_registration_number: existing.vat_registration_number,
    business_license_number: existing.business_license_number,
    business_type_lookup_value_id: existing.business_type_lookup_value_id,
    origin_lookup_value_id: existing.origin_lookup_value_id,
    entity_id: existing.entity_id,
    fiscal_year_id: existing.fiscal_year_id,
    contact_person_name: existing.contact_person_name,
    email: existing.email,
    phone: existing.phone,
    address: existing.address,
    bank_name: existing.bank_details?.bank_name ?? '',
    bank_branch: existing.bank_details?.branch ?? '',
    bank_account_name: existing.bank_details?.account_name ?? '',
    bank_account_number: existing.bank_details?.account_number ?? '',
    qualified_from: existing.qualified_from || '',
    qualified_to: existing.qualified_to || '',
    maximum_order_value: existing.maximum_order_value ?? '',
    currency_id: existing.currency_id || 'ETB',
    supplier_kpi_group_id: existing.supplier_kpi_group_id ? String(existing.supplier_kpi_group_id) : ''
  };

  const existingCategories = getRegistrationCategories(existing.id);
  if (existingCategories.length > 0) {
    setSelectedCategories(existingCategories);
  }

  const existingDocs = getRegistrationDocuments(existing.id);
  if (existingDocs.length > 0) {
    documentRows.value = existingDocs.map((d) => ({
      id: d.id,
      document_type_lookup_value_id: d.document_type_lookup_value_id,
      reference_number: d.reference_number,
      issued_at: d.issued_at,
      expires_at: d.expires_at,
      is_mandatory: d.is_mandatory,
      remarks: d.remarks
    }));
  }

  const existingPortalUsers = getRegistrationPortalUsers(existing.id);
  if (existingPortalUsers.length > 0) {
    portalUserRows.value = existingPortalUsers.map((u) => {
      const matched = findCoreUserById(u.portal_user_id) ?? findCoreUserByEmail(u.email);
      const split = splitFullName(u.full_name);
      return {
        id: u.id,
        portal_user_id: u.portal_user_id ?? matched?.id ?? null,
        email: u.email,
        first_name: u.first_name || matched?.first_name || split.first_name,
        middle_name: u.middle_name || matched?.middle_name || split.middle_name,
        last_name: u.last_name || matched?.last_name || split.last_name,
        full_name: u.full_name || matched?.full_name || '',
        phone: u.phone || matched?.phone || '',
        gender: u.gender || matched?.gender || '',
        birth_date: u.birth_date || matched?.birth_date || '',
        national_id: u.national_id || matched?.national_id || '',
        designation: u.designation,
        is_primary_contact: u.is_primary_contact
      };
    });
  }

  loadedStatus.value = existing.supplier_registration_status_lookup_value_id;
  nextTick(() => {
    isSaved.value = true;
    captureBaseline();
    isHydrating.value = false;
  });
});

const clearForm = () => {
  form.value = createEmptyForm();
  selectedCategoryIds.value = [];
  existingCategoryMeta.clear();
  documentRows.value = [];
  portalUserRows.value = [];
  portalUserValidationActive.value = false;
  fieldErrors.value = {};
  clearProblems();
  isSaved.value = false;
  toast.info('Form cleared.');
};

// ─── Validation ──────────────────────────────────────────────────────────────
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const findDuplicate = (key: 'tin' | 'email', value: string) => {
  if (isSupplierUpdateMode.value) return undefined;
  return supplierRegistrationsStore.value.find(
    (r) =>
      r.id !== editingId.value &&
      r.entity_id === form.value.entity_id &&
      r[key].trim().toLowerCase() === value.trim().toLowerCase() &&
      !['rejected', 'inactive'].includes(r.supplier_registration_status_lookup_value_id)
  );
};

/** Reads the form only, so the checklist can run it on every edit. */
const collectErrors = (isDraft: boolean): Record<string, string> => {
  const errors: Record<string, string> = {};
  if (!isDraft && !form.value.entity_id) errors.entity = 'Applied-to entity is required.';
  if (!form.value.legal_name.trim()) errors.legal_name = 'Legal name is required.';
  if (isDraft) return errors;

  if (!form.value.tin.trim()) {
    errors.tin = 'TIN is required.';
  } else {
    const dup = findDuplicate('tin', form.value.tin);
    if (dup) errors.tin = `TIN already registered on ${dup.registration_number}.`;
  }
  if (!form.value.business_type_lookup_value_id) errors.business_type = 'Business type is required.';
  if (!form.value.origin_lookup_value_id) errors.origin = 'Origin is required.';
  if (!form.value.contact_person_name.trim()) errors.contact_person_name = 'Contact person is required.';
  if (!form.value.email.trim()) {
    errors.email = 'Email is required.';
  } else if (!EMAIL_PATTERN.test(form.value.email.trim())) {
    errors.email = 'Enter a valid email address.';
  } else {
    const dup = findDuplicate('email', form.value.email);
    if (dup) errors.email = `Email already registered on ${dup.registration_number}.`;
  }
  if (!form.value.phone.trim()) errors.phone = 'Phone is required.';
  if (!form.value.address.trim()) errors.address = 'Head office address is required.';
  if (selectedCategoryIds.value.filter(Boolean).length === 0) {
    errors.categories = 'Select at least one procurement category.';
  }
  if (form.value.qualified_from && form.value.qualified_to && form.value.qualified_to < form.value.qualified_from) {
    errors.qualified_to = 'Qualified To must be on or after Qualified From.';
  }
  if (
    form.value.maximum_order_value !== '' &&
    form.value.maximum_order_value !== null &&
    Number(form.value.maximum_order_value) <= 0
  ) {
    errors.maximum_order_value = 'Enter a valid maximum order value.';
  }

  return errors;
};

const QUALIFICATION_FIELDS = ['qualified_to', 'maximum_order_value'];

const openFieldSection = (key: string) => {
  const isQualificationField = QUALIFICATION_FIELDS.includes(key);
  activeTab.value = isQualificationField ? 'documents' : 'details';
  if (isQualificationField) isQualificationOpen.value = true;
};

const goToTable = (tab: TabId, index: number, key: string) => {
  activeTab.value = tab;
  focusProblemTarget(...rowTargets(tab, index, key));
};

const collectProblems = (isDraft: boolean): ChecklistProblem[] => {
  const problems = fieldProblems(collectErrors(isDraft), openFieldSection);
  if (isDraft) return problems;

  documentRows.value.forEach((d, idx) => {
    const id = `documents-${d.id ?? d.row_key}`;
    if (!d.document_type_lookup_value_id) {
      problems.push({
        id,
        text: `Compliance document ${idx + 1}: select a document type.`,
        go: () => goToTable('documents', idx, 'document_type_lookup_value_id')
      });
    } else if (d.issued_at && d.expires_at && d.expires_at < d.issued_at) {
      problems.push({
        id,
        text: `Compliance document ${idx + 1}: the expiry date cannot be earlier than the issued date.`,
        go: () => goToTable('documents', idx, 'expires_at')
      });
    }
  });

  portalUserRows.value.forEach((row, idx) => {
    const found = isPortalRowEmpty(row)
      ? [{ key: 'email', text: 'Enter an email, full name and phone.' }]
      : [
          { key: 'email', text: getPortalEmailError(row, idx) },
          { key: 'full_name', text: getPortalNameError(row) },
          { key: 'phone', text: getPortalPhoneError(row, idx) }
        ].filter((e) => e.text);
    if (found.length === 0) return;
    problems.push({
      id: `portal_users-${row.id ?? row.row_key}`,
      text: `Portal user ${idx + 1}: ${found.map((e) => e.text).join(' ')}`,
      go: () => goToTable('portal_users', idx, found[0].key)
    });
  });
  return problems;
};

const {
  items: problemItems,
  isOpen: hasProblems,
  asDraft: problemsAsDraft,
  check: checkProblems,
  clear: clearProblems,
  goTo: goToProblem
} = useProblemChecklist(collectProblems);

/** An inline error goes away once its field is fixed, in step with the checklist. */
watch(
  [form, selectedCategoryIds],
  () => {
    const left = collectErrors(problemsAsDraft.value);
    fieldErrors.value = Object.fromEntries(
      Object.entries(fieldErrors.value).filter(([key]) => left[key])
    );
  },
  { deep: true }
);

const validateDraft = (): boolean => {
  fieldErrors.value = collectErrors(true);
  if (checkProblems(true)) return true;
  activeTab.value = 'details';
  return false;
};

const validateSubmit = (): boolean => {
  fieldErrors.value = collectErrors(false);
  portalUserValidationActive.value = true;
  if (checkProblems()) return true;

  const failedFields = Object.keys(fieldErrors.value);
  if (failedFields.length > 0) {
    openFieldSection(failedFields.find((key) => !QUALIFICATION_FIELDS.includes(key)) ?? failedFields[0]);
  } else {
    activeTab.value = problemItems.value.some((p) => p.id.startsWith('documents-')) ? 'documents' : 'portal_users';
  }
  return false;
};

// ─── Persistence ─────────────────────────────────────────────────────────────
const hasBankDetails = () =>
  [
    form.value.bank_name,
    form.value.bank_branch,
    form.value.bank_account_name,
    form.value.bank_account_number
  ].some((v) => v.trim());

const persist = (status: SupplierRegistrationStatus): { registrationId: number; createdUsersCount: number } => {
  const now = new Date();
  const timestamp = `${now.toISOString().split('T')[0]} ${now.toTimeString().slice(0, 5)}`;
  const isSubmitting = status !== 'draft';

  const payload = {
    logo_url: form.value.logo_url || undefined,
    legal_name: form.value.legal_name.trim(),
    trade_name: form.value.trade_name.trim(),
    tin: form.value.tin.trim(),
    vat_registration_number: form.value.vat_registration_number.trim(),
    business_license_number: form.value.business_license_number.trim(),
    contact_person_name: form.value.contact_person_name.trim(),
    email: form.value.email.trim(),
    phone: form.value.phone.trim(),
    address: form.value.address.trim(),
    bank_details: hasBankDetails()
      ? {
          bank_name: form.value.bank_name.trim(),
          branch: form.value.bank_branch.trim(),
          account_name: form.value.bank_account_name.trim(),
          account_number: form.value.bank_account_number.trim()
        }
      : null,
    business_type_lookup_value_id: (form.value.business_type_lookup_value_id ||
      'distributor') as SupplierBusinessType,
    origin_lookup_value_id: (form.value.origin_lookup_value_id || 'local') as ProcurementOrigin,
    entity_id: form.value.entity_id,
    fiscal_year_id: form.value.fiscal_year_id,
    qualified_from: form.value.qualified_from,
    qualified_to: form.value.qualified_to,
    maximum_order_value:
      form.value.maximum_order_value === '' || form.value.maximum_order_value === null
        ? null
        : Number(form.value.maximum_order_value),
    currency_id: form.value.currency_id || 'ETB',
    supplier_kpi_group_id: form.value.supplier_kpi_group_id ? Number(form.value.supplier_kpi_group_id) : null,
    supplier_registration_status_lookup_value_id: status
  };

  let registrationId: number;
  const existing = editingId.value
    ? supplierRegistrationsStore.value.find((r) => r.id === editingId.value)
    : undefined;

  if (existing) {
    registrationId = existing.id;
    Object.assign(existing, payload);
    if (isSubmitting) {
      existing.submitted_at = timestamp;
      existing.decided_at = null;
      existing.decided_by = null;
    }
  } else {
    registrationId = Math.max(0, ...supplierRegistrationsStore.value.map((r) => r.id)) + 1;
    supplierRegistrationsStore.value.unshift({
      id: registrationId,
      uuid: `sreg-${registrationId}-${Date.now()}`,
      registration_number: generateRegistrationNumber(
        supplierRegistrationsStore.value.map((r) => r.registration_number)
      ),
      ...payload,
      email_verified_at: null,
      phone_verified_at: null,
      verification_expires_at: null,
      submitted_at: isSubmitting ? timestamp : null,
      decided_at: null,
      decision_note: '',
      supplier_id: null,
      decided_by: null,
      state: 'active'
    });
  }

  // Persist Requested Categories
  const requestedCategoryIds = Array.from(new Set(selectedCategoryIds.value.filter(Boolean)));
  let nextCategoryId =
    Math.max(0, ...supplierRegistrationCategoriesStore.value.map((c) => c.id)) + 1;
  supplierRegistrationCategoriesStore.value = [
    ...supplierRegistrationCategoriesStore.value.filter(
      (c) => c.supplier_registration_id !== registrationId
    ),
    ...requestedCategoryIds.map((categoryId) => {
      const meta = existingCategoryMeta.get(categoryId);
      const id = meta?.id ?? nextCategoryId++;
      return {
        id,
        uuid: `srcat-${id}`,
        supplier_registration_id: registrationId,
        procurement_category_id: categoryId,
        is_approved: meta?.is_approved ?? null,
        state: 'active' as const
      };
    })
  ];

  // Persist Compliance Documents
  const validDocs = documentRows.value.filter((d) => d.document_type_lookup_value_id);
  const existingDocsById = new Map(
    supplierRegistrationDocumentsStore.value.map((d) => [d.id, d])
  );
  let nextDocId = Math.max(0, ...supplierRegistrationDocumentsStore.value.map((d) => d.id)) + 1;
  supplierRegistrationDocumentsStore.value = [
    ...supplierRegistrationDocumentsStore.value.filter(
      (d) => d.supplier_registration_id !== registrationId
    ),
    ...validDocs.map((d) => {
      const id = d.id ?? nextDocId++;
      const prevDoc = d.id ? existingDocsById.get(d.id) : undefined;
      return {
        id,
        uuid: `srdoc-${id}`,
        supplier_registration_id: registrationId,
        document_type_lookup_value_id: d.document_type_lookup_value_id,
        reference_number: d.reference_number.trim(),
        issued_at: d.issued_at,
        expires_at: d.expires_at,
        is_mandatory: Boolean(d.is_mandatory),
        review_result_lookup_value_id: prevDoc?.review_result_lookup_value_id ?? 'pending',
        verified_by: prevDoc?.verified_by ?? null,
        verified_at: prevDoc?.verified_at ?? null,
        remarks: d.remarks.trim(),
        state: 'active' as const
      };
    })
  ];

  // Persist Portal Users (link existing User or create new Party + UserDetail + User)
  const validUsers = portalUserRows.value.filter((u) => !isPortalRowEmpty(u));
  let createdUsersCount = 0;
  let nextUserId = Math.max(0, ...supplierRegistrationPortalUsersStore.value.map((u) => u.id)) + 1;
  supplierRegistrationPortalUsersStore.value = [
    ...supplierRegistrationPortalUsersStore.value.filter(
      (u) => u.supplier_registration_id !== registrationId
    ),
    ...validUsers.map((u) => {
      const id = u.id ?? nextUserId++;
      let linkedUser = u.portal_user_id ? findCoreUserById(u.portal_user_id) : undefined;
      if (!linkedUser && u.email.trim()) {
        const existingByEmail = findCoreUserByEmail(u.email);
        if (existingByEmail) {
          linkedUser = existingByEmail;
        } else {
          linkedUser = createCoreUser({
            first_name: u.first_name,
            middle_name: u.middle_name,
            last_name: u.last_name,
            email: u.email,
            phone: u.phone,
            gender: u.gender,
            birth_date: u.birth_date,
            national_id: u.national_id
          });
          createdUsersCount += 1;
        }
      }
      const first_name = linkedUser?.first_name ?? u.first_name.trim();
      const middle_name = linkedUser?.middle_name ?? u.middle_name.trim();
      const last_name = linkedUser?.last_name ?? u.last_name.trim();
      const full_name = linkedUser?.full_name ?? composeFullName(first_name, middle_name, last_name);
      return {
        id,
        uuid: `srpu-${id}`,
        supplier_registration_id: registrationId,
        portal_user_id: linkedUser?.id ?? u.portal_user_id,
        first_name,
        middle_name,
        last_name,
        full_name,
        email: linkedUser?.email ?? u.email.trim(),
        phone: linkedUser?.phone ?? u.phone.trim(),
        gender: linkedUser?.gender ?? u.gender,
        birth_date: linkedUser?.birth_date ?? u.birth_date,
        national_id: linkedUser?.national_id ?? u.national_id.trim(),
        designation: u.designation.trim(),
        is_primary_contact: Boolean(u.is_primary_contact),
        is_approved: null,
        portal_account_status_lookup_value_id: 'pending' as const,
        state: 'active' as const
      };
    })
  ];

  return { registrationId, createdUsersCount };
};

const persistSupplierUpdate = () => {
  const s = targetSupplier.value;
  if (!s) return;
  const today = new Date().toISOString().split('T')[0];

  // 1. Detect master-data changes grouped strictly per SUPPLIER_CHANGE_SCOPE (old values stay live until approved)
  type ChangeScope = 'identity' | 'contact' | 'address' | 'tax' | 'bank';
  const scopeBuckets = new Map<ChangeScope, { current: Record<string, string>; proposed: Record<string, string> }>();
  const recordFieldDiff = (bucketScope: ChangeScope, fieldLabel: string, curVal: string, nextVal: string) => {
    const entry = scopeBuckets.get(bucketScope) ?? { current: {}, proposed: {} };
    entry.current[fieldLabel] = curVal || '—';
    entry.proposed[fieldLabel] = nextVal || '—';
    scopeBuckets.set(bucketScope, entry);
  };

  const newBankSummary = [form.value.bank_name.trim(), form.value.bank_account_number.trim()]
    .filter(Boolean)
    .join(' — ');
  const normalizedOldBank = (s.bank_summary || '').replace(/\s*(?:—|—)\s*/g, ' — ').trim();
  if (newBankSummary && newBankSummary !== normalizedOldBank) {
    recordFieldDiff('bank', 'Bank Account', normalizedOldBank, newBankSummary);
  }
  if (form.value.tin.trim() !== s.tin) {
    recordFieldDiff('tax', 'TIN', s.tin, form.value.tin.trim());
  }
  if (form.value.vat_registration_number.trim() !== s.vat_registration_number) {
    recordFieldDiff('tax', 'VAT Registration', s.vat_registration_number, form.value.vat_registration_number.trim());
  }
  if (form.value.contact_person_name.trim() !== s.contact_person) {
    recordFieldDiff('contact', 'Contact Person', s.contact_person, form.value.contact_person_name.trim());
  }
  if (form.value.email.trim() !== s.email) {
    recordFieldDiff('contact', 'Email', s.email, form.value.email.trim());
  }
  if (form.value.phone.trim() !== s.phone) {
    recordFieldDiff('contact', 'Phone', s.phone, form.value.phone.trim());
  }
  if (form.value.address.trim() !== s.address) {
    recordFieldDiff('address', 'Address', s.address, form.value.address.trim());
  }
  if (form.value.legal_name.trim() !== s.legal_name) {
    recordFieldDiff('identity', 'Legal Name', s.legal_name, form.value.legal_name.trim());
  }

  // One open request per scope: stop before anything is created
  const blocking = [...scopeBuckets.keys()].map((scope) => getOpenChangeRequest(s, scope)).find(Boolean);
  if (blocking) {
    toast.error(`${blocking.request_number} is still open for ${blocking.scope} changes. Decide it first.`);
    return;
  }

  let createdChangeReqCount = 0;
  scopeBuckets.forEach((diff, bucketScope) => {
    createdChangeReqCount += 1;
    const reqNo = `SCHG-2026-${String(s.change_requests.length + 1).padStart(4, '0')}`;
    s.change_requests.unshift({
      id: Date.now() + createdChangeReqCount,
      request_number: reqNo,
      scope: bucketScope,
      channel: 'internal',
      channel_lookup_value_id: 'internal',
      supplier_user_id: s.portal_users[0]?.id ?? null,
      reason: 'Submitted via Update Supplier workflow.',
      effective_from: today,
      applied_at: null,
      status: 'submitted',
      supplier_change_status_lookup_value_id: 'submitted',
      current_values: diff.current,
      proposed_values: diff.proposed
    });
  });

  // 2. Detect Qualification / Compliance Document / Category renewal -> stage as pending_qualification (keep live approved qualification untouched)
  const newMaxOrder =
    form.value.maximum_order_value === '' || form.value.maximum_order_value === null
      ? null
      : Number(form.value.maximum_order_value);
  const currentKpiId = getSupplierAssignedKpiGroup(s.code)?.id ? String(getSupplierAssignedKpiGroup(s.code)!.id) : '';
  const windowOrCapChanged =
    form.value.qualified_from !== s.qualification.qualified_from ||
    form.value.qualified_to !== s.qualification.qualified_to ||
    newMaxOrder !== s.qualification.maximum_order_value ||
    (form.value.supplier_kpi_group_id || '') !== currentKpiId;
  const docsOrCategoriesChanged =
    documentRows.value.length !== s.documents.length ||
    selectedCategoryIds.value.length !== s.categories.length ||
    selectedCategoryIds.value.some((id) => !existingCategoryMeta.has(id));
  const qualChanged = windowOrCapChanged || docsOrCategoriesChanged;

  if (qualChanged) {
    const requestedCatNames = selectedCategoryIds.value
      .map((id) => categoryOptions.find((o) => o.value === id)?.label ?? id);
    const pendingQualNo = `SQUAL-2026-${String(Date.now()).slice(-4)}`;
    s.pending_qualification = {
      qualification_number: pendingQualNo,
      application_type: windowOrCapChanged ? 'renewal' : 'category_extension',
      qualified_from: form.value.qualified_from || s.qualification.qualified_from,
      qualified_to: form.value.qualified_to || s.qualification.qualified_to,
      maximum_order_value: newMaxOrder,
      currency_id: form.value.currency_id || s.qualification.currency_id,
      kpi_group_id: form.value.supplier_kpi_group_id ? Number(form.value.supplier_kpi_group_id) : null,
      requested_category_names: requestedCatNames,
      documents: documentRows.value
        .filter((d) => d.document_type_lookup_value_id)
        .map((d, idx) => ({
          id: d.id ?? Date.now() + 100 + idx,
          document_type:
            supplierDocumentTypeOptions.find((o) => o.value === d.document_type_lookup_value_id)?.label ??
            String(d.document_type_lookup_value_id),
          reference_number: d.reference_number.trim() || `REF-${idx + 1}`,
          issued_at: d.issued_at || today,
          expires_at: d.expires_at || null,
          is_mandatory: d.is_mandatory,
          review_result: 'pending',
          verified_by: null
        })),
      submitted_at: today,
      submitted_by: 'Marta Tadesse',
      status: 'submitted'
    };

    s.status_logs.unshift({
      id: Date.now() + 200,
      scope: 'Qualification Renewal',
      from_status: s.qualification.status,
      to_status: 'submitted',
      effective_from: today,
      effective_to: null,
      changed_at: today,
      changed_by: 'Marta Tadesse',
      reason: `Qualification renewal ${pendingQualNo} submitted (${s.pending_qualification.qualified_from} → ${s.pending_qualification.qualified_to}); active qualification stays in force until approved.`
    });
  }

  // 3. Sync Portal Users (link existing User or create new User + UserDetail)
  const validUsers = portalUserRows.value.filter((u) => !isPortalRowEmpty(u));
  if (validUsers.length > 0) {
    s.portal_users = validUsers.map((u, idx) => {
      let linkedUser = u.portal_user_id ? findCoreUserById(u.portal_user_id) : undefined;
      if (!linkedUser && u.email.trim()) {
        linkedUser =
          findCoreUserByEmail(u.email) ??
          createCoreUser({
            first_name: u.first_name,
            middle_name: u.middle_name,
            last_name: u.last_name,
            email: u.email,
            phone: u.phone,
            gender: u.gender,
            birth_date: u.birth_date,
            national_id: u.national_id
          });
      }
      return {
        id: u.id ?? Date.now() + idx,
        portal_user_id: formatCoreUserCode(linkedUser?.id ?? u.portal_user_id) || undefined,
        full_name: linkedUser?.full_name ?? composeFullName(u.first_name, u.middle_name, u.last_name),
        email: linkedUser?.email ?? u.email.trim(),
        phone: linkedUser?.phone ?? u.phone.trim(),
        designation: u.designation.trim() || 'Supplier Contact',
        is_primary_contact: Boolean(u.is_primary_contact),
        status: 'active',
        portal_account_status_lookup_value_id: 'active'
      };
    });
  }

  isSaved.value = true;
  if (createdChangeReqCount > 0 && qualChanged) {
    toast.success(`${createdChangeReqCount} change request(s) and qualification renewal submitted for approval.`);
  } else if (createdChangeReqCount > 0) {
    toast.success(`${createdChangeReqCount} change request(s) submitted — current approved values remain live until approved.`);
  } else if (qualChanged) {
    toast.success('Qualification renewal submitted — existing approved qualification stays active until reviewed.');
  } else {
    toast.success('Supplier profile update submitted.');
  }
  router.push('/procurement/suppliers');
};

const handleSubmit = () => {
  if (!validateSubmit()) return;
  if (isSupplierUpdateMode.value) {
    persistSupplierUpdate();
    return;
  }
  const previous = editingId.value
    ? supplierRegistrationsStore.value.find((r) => r.id === editingId.value)
    : undefined;
  const nextStatus: SupplierRegistrationStatus =
    previous?.supplier_registration_status_lookup_value_id === 'returned'
      ? 'pending_review'
      : 'pending_verification';
  const { createdUsersCount } = persist(nextStatus);
  isSaved.value = true;
  const userSuffix =
    createdUsersCount > 0
      ? ` ${createdUsersCount} new user account${createdUsersCount === 1 ? '' : 's'} created.`
      : '';
  toast.success(
    (nextStatus === 'pending_review'
      ? 'Registration resubmitted for review.'
      : 'Registration submitted. Verification links sent to the supplier.') + userSuffix
  );
  router.push('/procurement/supplier-registrations');
};

const handleSaveDraft = () => {
  if (!validateDraft()) return;
  persist('draft');
  isSaved.value = true;
  toast.success('Registration saved as draft.');
  router.push('/procurement/supplier-registrations');
};

const topBarMenuItems = computed<DropdownMenuItem[]>(() => [
  { key: 'save-draft', label: 'Save as Draft', icon: Save, onClick: handleSaveDraft }
]);
</script>

<template>
  <div class="registration-create-page">
    <!-- Top Bar directly on transparent canvas -->
    <div class="create-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <SaveStateBadge :isSaved="isSaved" :isDraft="isDraftState" />
        </template>
      </AppBreadcrumb>

      <div class="top-bar-actions">
        <BaseDropdownMenu v-if="!isSupplierUpdateMode" :items="topBarMenuItems" minWidth="180px">
          <template #trigger="{ toggle }">
            <AppButton variant="secondary-gray" size="md" @click.stop="toggle">
              <MoreVertical :size="16" />
            </AppButton>
          </template>
        </BaseDropdownMenu>
        <FormClearUndoButton
          :is-undo="canUndo"
          size="md"
          @clear="clearForm"
          @undo="undoChanges"
        />
        <AppButton variant="primary" size="md" @click="handleSubmit">
          {{ isSupplierUpdateMode ? 'Request' : 'Submit' }}
        </AppButton>
      </div>
    </div>

    <ProblemChecklist
      v-if="hasProblems"
      :items="problemItems"
      :action-label="problemsAsDraft ? 'Save as Draft' : isSupplierUpdateMode ? 'Request' : 'Submit'"
      @select="goToProblem"
      @action="problemsAsDraft ? handleSaveDraft() : handleSubmit()"
      @close="clearProblems"
    />

    <div class="tabs-header-wrap">
      <BaseTabs v-model="activeTab" :tabs="tabs" />
    </div>

    <!-- TAB 1: REGISTRATION DETAILS (SupplierRegistration — main card + optional Bank Details) -->
    <div v-show="activeTab === 'details'" class="tab-panel-stack">
      <!-- Main Card: Company Logo + Business Identity + Contact & Address -->
      <div class="clean-card form-card-body">
        <!-- Optional Company Logo Uploader (EmployeeCreate Standard) -->
        <div class="logo-upload-row">
          <div class="logo-preview-circle">
            <img v-if="form.logo_url" :src="form.logo_url" alt="Company Logo" class="logo-preview-img" />
            <div v-else class="logo-empty-placeholder">
              <ImageIcon :size="24" class="logo-empty-icon" />
              <span>No Media</span>
            </div>
          </div>
          <div class="logo-upload-controls">
            <div class="logo-upload-buttons">
              <AppButton variant="outline" size="md" @click="triggerLogoUpload">
                <template #icon-left><Upload :size="14" /></template>
                Upload New Logo
              </AppButton>
              <button
                v-if="form.logo_url"
                type="button"
                class="btn-remove-logo"
                @click="removeLogo"
              >
                Remove
              </button>
              <input
                ref="logoFileInput"
                type="file"
                accept="image/png,image/jpeg"
                class="hidden-file-input"
                @change="handleLogoChange"
              />
            </div>
            <p class="logo-upload-hint">
              At least 800×800 px recommended and size should be less than 10MB. JPG or PNG is allowed.
            </p>
          </div>
        </div>

        <div class="card-row-divider"></div>

        <div class="form-grid-3">
          <FormEntitySelect
            v-model="form.entity_id"
            label="Applied To Entity"
            :options="entityOptions"
            placeholder="Select Entity"
            :error="fieldErrors.entity"
            data-problem="entity"
            required
          />
          <FormInput
            v-model="form.legal_name"
            label="Legal Name"
            :error="fieldErrors.legal_name"
            data-problem="legal_name"
            required
          />
          <FormInput v-model="form.trade_name" label="Trade Name" />
        </div>

        <div class="form-grid-3">
          <FormInput v-model="form.tin" label="TIN" :error="fieldErrors.tin" data-problem="tin" required />
          <FormInput v-model="form.vat_registration_number" label="VAT Registration Number" />
          <FormInput v-model="form.business_license_number" label="Business License Number" />
        </div>

        <div class="form-grid-3">
          <FormSelect
            v-model="form.business_type_lookup_value_id"
            label="Business Type"
            :options="businessTypeOptions"
            placeholder="Select Type"
            :error="fieldErrors.business_type"
            data-problem="business_type"
            required
          />
          <FormSelect
            v-model="form.origin_lookup_value_id"
            label="Origin"
            :options="originOptions"
            placeholder="Select Origin"
            :error="fieldErrors.origin"
            data-problem="origin"
            required
          />
          <FormSelect
            v-model="form.fiscal_year_id"
            label="Fiscal Year"
            :options="fiscalYearOptions"
            placeholder="Select Year"
          />
        </div>

        <div class="card-row-divider"></div>

        <div class="form-grid-3">
          <FormInput
            v-model="form.contact_person_name"
            label="Contact Person"
            :error="fieldErrors.contact_person_name"
            data-problem="contact_person_name"
            required
          />
          <FormInput
            v-model="form.email"
            type="email"
            label="Email"
            :error="fieldErrors.email"
            data-problem="email"
            required
          />
          <FormInput v-model="form.phone" type="tel" label="Phone" :error="fieldErrors.phone" data-problem="phone" required />
        </div>

        <div class="form-grid-3">
          <FormInput
            v-model="form.address"
            label="Head Office Address"
            :error="fieldErrors.address"
            data-problem="address"
            required
          />
          <FormSelect
            v-model="selectedCategoryIds"
            label="Procurement Categories"
            placeholder="Select Categories"
            :options="categoryOptions"
            :multiple="true"
            :searchable="true"
            :clearable="true"
            :error="fieldErrors.categories"
            data-problem="categories"
            hint="Select one or more procurement categories to request qualification and bidding eligibility."
            required
          />
        </div>
      </div>

      <!-- Collapsible Card: Bank Details (optional) -->
      <div class="clean-card accordion-card">
        <div
          class="card-accordion-header"
          :class="{ 'is-collapsed': !isBankOpen }"
          @click="isBankOpen = !isBankOpen"
        >
          <span>Bank Details</span>
          <ChevronDown v-if="isBankOpen" :size="16" class="header-chevron" />
          <ChevronRight v-else :size="16" class="header-chevron" />
        </div>
        <div v-show="isBankOpen" class="form-card-body">
          <div class="form-grid-3">
            <FormInput v-model="form.bank_name" label="Bank Name" />
            <FormInput v-model="form.bank_branch" label="Bank Branch" />
            <FormInput v-model="form.bank_account_name" label="Account Name" />
          </div>

          <div class="form-grid-3">
            <FormInput v-model="form.bank_account_number" label="Account Number" />
          </div>
        </div>
      </div>
    </div>

    <!-- TAB 2: QUALIFICATION (SupplierQualification + SupplierQualificationDocument) -->
    <div v-show="activeTab === 'documents'" class="tab-panel-stack">
      <!-- Collapsible Card: Qualification Terms (SupplierQualification) -->
      <div class="clean-card accordion-card">
        <div
          class="card-accordion-header"
          :class="{ 'is-collapsed': !isQualificationOpen }"
          @click="isQualificationOpen = !isQualificationOpen"
        >
          <span>Qualification Terms</span>
          <ChevronDown v-if="isQualificationOpen" :size="16" class="header-chevron" />
          <ChevronRight v-else :size="16" class="header-chevron" />
        </div>
        <div v-show="isQualificationOpen" class="form-card-body">
          <div class="form-grid-3">
            <FormInput v-model="form.qualified_from" type="date" label="Qualified From" />
            <FormInput
              v-model="form.qualified_to"
              type="date"
              label="Qualified To"
              :error="fieldErrors.qualified_to"
              data-problem="qualified_to"
            />
            <FormInput
              v-model="form.maximum_order_value"
              type="number"
              label="Maximum Order Value"
              :min="0"
              :error="fieldErrors.maximum_order_value"
              data-problem="maximum_order_value"
            />
          </div>

          <div class="form-grid-3">
            <FormSelect
              v-model="form.currency_id"
              label="Currency"
              :options="currencyOptions"
              placeholder="Select Currency"
            />
            <FormSelect
              v-model="form.supplier_kpi_group_id"
              label="Assigned KPI Group"
              :options="kpiGroupSelectOptions"
              placeholder="Select KPI Group"
              hint="Ties this supplier to a 100%-balanced KPI set for periodic scorecards."
            />
          </div>
        </div>
      </div>

      <!-- Compliance Documents (SupplierQualificationDocument) -->
      <div class="clean-card subtable-card-container" data-problem="documents">
        <div class="subtable-header-row">
          <div class="subtable-heading">
            <h3 class="subtable-title">Compliance Documents</h3>
            <p class="subtable-subtitle">
              Track trade licenses, tax clearance certificates, and mandatory compliance attachments required for qualification.
            </p>
          </div>
          <div class="subtable-stat-outline">
            <span class="subtable-stat-label">Documents</span>
            <span class="subtable-stat-value tabular-nums">{{ documentRows.length }}</span>
          </div>
        </div>

        <DynamicSubTable
          v-model="documentRows"
          :columns="documentColumns"
          entityName="Compliance Document"
          entityNamePlural="Compliance Documents"

          :newRowFactory="createDocumentRow"
        >
          <template #expand-modal="{ row, getRowOptions }">
            <div class="modal-expand-grid">
              <div class="form-grid-2">
                <FormSelect
                  v-model="row.document_type_lookup_value_id"
                  label="Document Type"
                  :options="getRowOptions('document_type_lookup_value_id')"
                  placeholder="Select Document"
                  :searchable="true"
                  required
                />
                <FormInput v-model="row.reference_number" label="Reference Number" />
              </div>

              <div class="form-grid-2">
                <FormInput v-model="row.issued_at" type="date" label="Issued Date" />
                <FormInput v-model="row.expires_at" type="date" label="Expiry Date" />
              </div>

              <div class="modal-checkbox-grid">
                <FormCheckbox
                  v-model="row.is_mandatory"
                  label="Mandatory for Approval"
                  description="Registration and qualification approval waits until this document is verified compliant."
                />
              </div>

              <FormTextarea v-model="row.remarks" label="Remarks" :rows="3" />
            </div>
          </template>
        </DynamicSubTable>
      </div>
    </div>

    <!-- TAB 4: PORTAL USERS (SupplierUser -> Common Module User / UserDetail) -->
    <div v-show="activeTab === 'portal_users'" class="tab-panel-stack">
      <div class="clean-card subtable-card-container" data-problem="portal_users">
        <div class="subtable-header-row">
          <div class="subtable-heading">
            <h3 class="subtable-title">Portal Users</h3>
            <p class="subtable-subtitle">
              Search an existing User by email to autofill their profile, or enter a new email and required identity fields to create a User account.
            </p>
          </div>
          <div class="subtable-stat-outline">
            <span class="subtable-stat-label">Users</span>
            <span class="subtable-stat-value tabular-nums">{{ portalUserRows.length }}</span>
          </div>
        </div>

        <DynamicSubTable
          v-model="portalUserRows"
          :columns="portalUserColumns"
          entityName="Portal User"
          entityNamePlural="Portal Users"

          :newRowFactory="() => createPortalUserRow(portalUserRows.length === 0)"
        >
          <!-- Column 1: Email-first lookup / inline create -->
          <template #cell-email="{ row, index }">
            <UserEmailLookup
              v-model="row.email"
              variant="cell"
              :selected-user-id="row.portal_user_id"
              :exclude-user-ids="getExcludedPortalUserIds(index)"
              :error="getPortalEmailError(row, index)"
              :data-cell-row="index"
              data-cell-key="email"
              @select="(user) => onPortalUserSelected(row, user)"
              @clear="() => onPortalUserCleared(row)"
              @create-new="(email) => onPortalUserCreateNew(row, email)"
            />
          </template>

          <!-- Column 2: Full Name (autofilled & locked when existing User selected) -->
          <template #cell-full_name="{ row, index }">
            <div
              class="portal-cell-wrap"
              :class="{
                'is-locked': Boolean(row.portal_user_id),
                'is-error': Boolean(getPortalNameError(row))
              }"
            >
              <span v-if="row.portal_user_id" class="portal-cell-readonly">{{ row.full_name }}</span>
              <input
                v-else
                type="text"
                class="portal-cell-input"
                :data-cell-row="index"
                data-cell-key="full_name"
                :value="row.full_name"
                @input="(e) => onPortalFullNameInput(row, (e.target as HTMLInputElement).value)"
              />
              <span v-if="getPortalNameError(row)" class="portal-cell-error">
                {{ getPortalNameError(row) }}
              </span>
            </div>
          </template>

          <!-- Column 3: Phone (autofilled & locked when existing User selected) -->
          <template #cell-phone="{ row, index }">
            <div
              class="portal-cell-wrap"
              :class="{
                'is-locked': Boolean(row.portal_user_id),
                'is-error': Boolean(getPortalPhoneError(row, index))
              }"
            >
              <span v-if="row.portal_user_id" class="portal-cell-readonly tabular-nums">{{ row.phone }}</span>
              <input
                v-else
                type="tel"
                v-model="row.phone"
                class="portal-cell-input tabular-nums"
                :data-cell-row="index"
                data-cell-key="phone"
              />
              <span v-if="getPortalPhoneError(row, index)" class="portal-cell-error">
                {{ getPortalPhoneError(row, index) }}
              </span>
            </div>
          </template>

          <!-- Expanded Row Modal: Full UserDetail + SupplierUser schema fields -->
          <template #expand-modal="{ row, index }">
            <div class="modal-expand-grid">
              <UserEmailLookup
                v-model="row.email"
                variant="default"
                label="Portal Email"
                required
                :selected-user-id="row.portal_user_id"
                :exclude-user-ids="getExcludedPortalUserIds(index)"
                :error="getPortalEmailError(row, index)"
                :hint="getPortalEmailHint(row)"
                @select="(user) => onPortalUserSelected(row, user)"
                @clear="() => onPortalUserCleared(row)"
                @create-new="(email) => onPortalUserCreateNew(row, email)"
              />

              <div class="form-grid-2">
                <FormInput
                  v-model="row.first_name"
                  label="First Name"
                  required
                  :disabled="Boolean(row.portal_user_id)"
                  :error="getPortalFirstNameError(row)"
                  @update:model-value="() => syncPortalFullNameFromParts(row)"
                />
                <FormInput
                  v-model="row.middle_name"
                  label="Middle Name"
                  :disabled="Boolean(row.portal_user_id)"
                  @update:model-value="() => syncPortalFullNameFromParts(row)"
                />
              </div>

              <div class="form-grid-2">
                <FormInput
                  v-model="row.last_name"
                  label="Last Name"
                  required
                  :disabled="Boolean(row.portal_user_id)"
                  :error="getPortalLastNameError(row)"
                  @update:model-value="() => syncPortalFullNameFromParts(row)"
                />
                <FormInput
                  v-model="row.phone"
                  type="tel"
                  label="Phone"
                  required
                  :disabled="Boolean(row.portal_user_id)"
                  :error="getPortalPhoneError(row, index)"
                />
              </div>

              <FormSelect
                v-model="row.gender"
                label="Gender"
                :options="coreUserGenderOptions"
                placeholder="Select Gender"
                :clearable="true"
                :disabled="Boolean(row.portal_user_id)"
              />

              <div class="form-grid-2">
                <FormInput
                  v-model="row.national_id"
                  label="National ID"
                  :disabled="Boolean(row.portal_user_id)"
                />
                <FormInput
                  v-model="row.designation"
                  label="Designation"
                  hint="Job title at the supplier organization."
                />
              </div>

              <div class="modal-checkbox-grid">
                <FormCheckbox
                  v-model="row.is_primary_contact"
                  label="Primary Contact"
                  description="Main supplier contact for RFQs, awards, and portal notifications."
                />
              </div>
            </div>
          </template>
        </DynamicSubTable>
      </div>
    </div>
  </div>
</template>

<style scoped>
.registration-create-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.create-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  background: transparent;
  border: none;
  box-shadow: none;
  padding: 0;
}

.top-bar-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.tabs-header-wrap {
  display: flex;
  align-items: center;
}

.tab-panel-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.clean-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
  overflow: hidden;
}

.accordion-card {
  overflow: hidden;
  border-radius: 12px;
}

.card-accordion-header {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 4px;
  padding: 16px 24px;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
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

.header-chevron {
  color: var(--alias-color-text-tertiary, #737373);
  flex-shrink: 0;
}

.form-card-body {
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.logo-upload-row {
  display: flex;
  align-items: center;
  gap: 20px;
}

.logo-preview-circle {
  width: 88px;
  height: 88px;
  border-radius: 9999px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background-color: var(--alias-color-background-primary, #fafafa);
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  flex-shrink: 0;
}

.logo-preview-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.logo-empty-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.logo-empty-icon {
  color: var(--alias-color-text-tertiary, #a1a1a1);
}

.logo-upload-controls {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.logo-upload-buttons {
  display: flex;
  align-items: center;
  gap: 12px;
}

.btn-remove-logo {
  background: none;
  border: none;
  padding: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-icon-error, #e7000b);
  cursor: pointer;
}

.hidden-file-input {
  display: none;
}

.logo-upload-hint {
  margin: 0;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.form-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

.form-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20px;
}

.grid-span-2 {
  grid-column: span 2;
}

.card-row-divider {
  height: 1px;
  background-color: var(--alias-color-background-tertiary, #e5e5e5);
  width: 100%;
}

.checkbox-cards-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  align-items: start;
}

.subtable-card-container {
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

.modal-expand-grid {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.modal-checkbox-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px 16px;
  padding-top: 12px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.portal-cell-wrap {
  width: 100%;
  min-height: 42px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  box-sizing: border-box;
}

.portal-cell-wrap.is-locked {
  background-color: var(--alias-color-background-primary, #fafafa);
  cursor: default;
}

.portal-cell-wrap.is-error {
  background-color: var(--alias-color-background-error-surface, #fef2f2);
  box-shadow: inset 0 0 0 1.5px var(--qmt-input-border-error, #ffa2a2);
}

.portal-cell-readonly {
  padding: 8px 14px;
  font-family: var(--qmt-font-family-sans);
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 18px;
  color: var(--alias-color-text-secondary, #404040);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.portal-cell-input {
  width: 100%;
  min-height: 42px;
  padding: 8px 14px;
  border: none;
  outline: none;
  background: transparent;
  font-family: var(--qmt-font-family-sans);
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 18px;
  color: var(--alias-color-text-secondary, #404040);
  box-sizing: border-box;
}

.portal-cell-error {
  padding: 0 14px 6px 14px;
  font-family: var(--qmt-font-family-sans);
  font-size: var(--qmt-font-size-xs, 11px);
  line-height: 16px;
  color: var(--qmt-input-hint-error, #c10007);
}

@media (max-width: 960px) {
  .form-grid-2,
  .form-grid-3,
  .modal-checkbox-grid {
    grid-template-columns: 1fr;
  }

  .grid-span-2 {
    grid-column: span 1;
  }
}
</style>
