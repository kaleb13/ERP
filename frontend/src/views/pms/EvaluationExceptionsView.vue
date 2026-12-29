<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch, onActivated } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  UserCheck,
  CalendarClock,
  Eye,
  Ban,
  Trash2,
  Plus,
  MoreVertical,
  ArrowUp,
  ArrowDown,
  Edit2
} from 'lucide-vue-next';
import AppBreadcrumb from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import AppDataTable, { type ColumnDef, type SortOption } from '../../components/common/tables/AppDataTable.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import BaseTabs from '../../components/common/navigation/BaseTabs.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormEntitySelect from '../../components/common/forms/FormEntitySelect.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import TableFloatingBar from '../../components/common/tables/TableFloatingBar.vue';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import { openCaseStatusMenu, openExtensionStatusMenu } from './evaluationStatusMenus';
import { useToast } from '../../composables/useToast';
import { formatDisplayDate } from '../../utils/dateFormat';
import {
  specialCasesStore,
  extensionRequestsStore,
  caseStateOptions,
  caseTypeLabel,
  treatmentLabel,
  isDuplicateCase,
  nextCaseId,
  nextCaseCode,
  caseStateLabel,
  requestStateOptions,
  extensionScopeLabel,
  nextRequestId,
  nextRequestCode,
  requestStateLabel,
  caseStateColor,
  requestStateColor,
  caseTypeOptions,
  treatmentOptions,
  exceptionEntityOptions,
  getExceptionPeriodOptions,
  getExceptionEmployeeOptions,
  getExceptionUnitOptions,
  isOptionListed,
  formatOneDecimal,
  expireLapsedExtensions,
  serviceMonthsHint,
  canMoveCase,
  checkDecimalField,
  parseDecimalField,
  checkCaseDates,
  evaluationDueDateOf,
  needsPreviousOffice,
  type SpecialCaseType,
  type CaseTreatment,
  type PerformanceSpecialCase,
  type EvaluationExtensionRequest
} from './evaluationExceptionData';
import {
  getPeriods,
  findEmployee,
  findUnit,
  currentEmployeeId,
  findPeriod,
  entityName
} from './evaluationSharedData';
import {
  recordPmsActivityChange,
  removePmsRecordActivityLogs
} from './pmsActivityLogData';
import { describeAppraisalEffect } from './appraisalData';
import {
  getSpecialCaseLockInfo,
  getSpecialCaseDeleteBlocker,
  getExtensionRequestLockInfo,
  getExtensionRequestDeleteBlocker
} from './pmsReferenceGuards';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();
const { confirmDelete } = useConfirmDelete();
const activeTab = ref(route.query.tab === 'extensions' ? 'extensions' : 'special_cases');

watch(
  () => route.query.tab,
  (tab) => {
    activeTab.value = tab === 'extensions' ? 'extensions' : 'special_cases';
  }
);

const tabs = computed(() => [
  { id: 'special_cases', label: 'Special Cases', icon: UserCheck, count: specialCasesStore.value.length },
  { id: 'extensions', label: 'Extension Requests', icon: CalendarClock, count: extensionRequestsStore.value.length }
]);

const caseSearch = ref('');
const caseFilterPeriod = ref('');
const caseFilterStatus = ref('');
const caseSortKey = ref('code');
const caseSortOrder = ref<'asc' | 'desc'>('desc');
const casePage = ref(1);
const casePerPage = ref(10);
const selectedCaseIds = ref<number[]>([]);

const caseColumns = ref<ColumnDef[]>([
  { key: 'case', label: 'Case', visible: true, sortable: true, hideable: false },
  { key: 'employee', label: 'Employee', visible: true, sortable: true },
  { key: 'period', label: 'Period', visible: true, sortable: false },
  { key: 'condition', label: 'Condition', visible: true, sortable: true },
  { key: 'service', label: 'Service', visible: true, sortable: false },
  { key: 'treatment', label: 'Treatment', visible: true, sortable: true },
  { key: 'status', label: 'Status', visible: true, sortable: true },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false }
]);

const caseSortOptions: SortOption[] = [
  { key: 'code', label: 'Case Code' },
  { key: 'condition', label: 'Condition' },
  { key: 'status', label: 'Status' }
];

const periodFilterOptions = computed(() => [
  { value: '', label: 'All Periods' },
  ...getPeriods().map((period) => ({ value: String(period.id), label: `${period.name} (${period.code})` }))
]);

const caseStatusFilterOptions = [{ value: '', label: 'All Statuses' }, ...caseStateOptions];
const caseFilterCount = computed(() => [caseFilterPeriod.value, caseFilterStatus.value].filter(Boolean).length);

function clearCaseFilters() {
  caseFilterPeriod.value = '';
  caseFilterStatus.value = '';
  casePage.value = 1;
}

const filteredCases = computed(() => {
  const query = caseSearch.value.trim().toLowerCase();
  const matches = specialCasesStore.value.filter((specialCase) => {
    if (
      caseFilterPeriod.value && String(specialCase.performance_period_id) !== caseFilterPeriod.value
      || caseFilterStatus.value && specialCase.case_state_lookup_value_id !== caseFilterStatus.value
    ) {
      return false;
    }
    if (!query) {
      return true;
    }
    const employee = findEmployee(specialCase.employee_id);
    return (
      specialCase.code.toLowerCase().includes(query)
      || (employee?.name.toLowerCase().includes(query) ?? false)
      || caseTypeLabel(specialCase.case_type_lookup_value_id).toLowerCase().includes(query)
      || treatmentLabel(specialCase.treatment_lookup_value_id).toLowerCase().includes(query)
    );
  });
  const direction = caseSortOrder.value === 'asc' ? 1 : -1;
  return [...matches]
    .sort((a, b) => caseSortKey.value === 'condition' ? a.case_type_lookup_value_id.localeCompare(b.case_type_lookup_value_id) * direction : caseSortKey.value === 'status' ? a.case_state_lookup_value_id.localeCompare(b.case_state_lookup_value_id) * direction : a.code.localeCompare(b.code) * direction);
});

const pagedCases = computed(() => {
  const start = (casePage.value - 1) * casePerPage.value;
  return filteredCases.value.slice(start, start + casePerPage.value);
});

const isCaseColumnVisible = (key: string) =>
  caseColumns.value.find((caseColumn) => caseColumn.key === key)?.visible !== false;

function toggleCaseColumn(key: string) {
  const column = caseColumns.value.find((item) => item.key === key);
  if (column && column.hideable !== false) column.visible = !column.visible;
}

function toggleCaseSort(key: string) {
  if (caseSortKey.value === key) {
    caseSortOrder.value = caseSortOrder.value === 'asc' ? 'desc' : 'asc';
  } else {
    caseSortKey.value = key;
    caseSortOrder.value = 'asc';
  }
}

const allCasesSelected = computed(() =>
  pagedCases.value.length > 0
  && pagedCases.value.every((specialCase) => selectedCaseIds.value.includes(specialCase.id))
);
const someCasesSelected = computed(() =>
  pagedCases.value.some((specialCase) => selectedCaseIds.value.includes(specialCase.id))
  && !allCasesSelected.value
);

function toggleAllCases(checked: boolean) {
  const pageIds = pagedCases.value.map((specialCase) => specialCase.id);
  if (checked) {
    selectedCaseIds.value = Array.from(new Set([...selectedCaseIds.value, ...pageIds]));
  } else {
    selectedCaseIds.value = selectedCaseIds.value
      .filter((selectedCaseId) => !pageIds.includes(selectedCaseId));
  }
}

function toggleCase(id: number, checked: boolean) {
  if (checked) {
    if (!selectedCaseIds.value.includes(id)) {
      selectedCaseIds.value.push(id);
    }
  } else {
    selectedCaseIds.value = selectedCaseIds.value.filter((selectedCaseId) => selectedCaseId !== id);
  }
}

const caseModalOpen = ref(false);
const caseErrors = reactive<Record<string, string>>({});

const caseForm = reactive({
  entity_id: '',
  employee_id: '',
  performance_period_id: '',
  case_type_lookup_value_id: '',
  start_date: '',
  end_date: '',
  absence_days: '',
  qualifying_service_months: '',
  treatment_lookup_value_id: ''
});

function openCaseCreate() {
  caseForm.entity_id = '';
  caseForm.employee_id = '';
  caseForm.performance_period_id = '';
  caseForm.case_type_lookup_value_id = '';
  caseForm.start_date = '';
  caseForm.end_date = '';
  caseForm.absence_days = '';
  caseForm.qualifying_service_months = '';
  caseForm.treatment_lookup_value_id = '';
  Object.keys(caseErrors).forEach((key) => delete caseErrors[key]);
  caseModalOpen.value = true;
}

const caseEmployeeOptions = computed(() => getExceptionEmployeeOptions(caseForm.entity_id));
const casePeriodOptions = computed(() => getExceptionPeriodOptions(caseForm.entity_id));

/** Entity changed: keep what still belongs to it, clear only what no longer applies. */
function onCaseEntityChange() {
  if (!isOptionListed(caseEmployeeOptions.value, caseForm.employee_id)) caseForm.employee_id = '';
  if (!isOptionListed(casePeriodOptions.value, caseForm.performance_period_id)) caseForm.performance_period_id = '';
}

function submitCase() {
  Object.keys(caseErrors).forEach((key) => delete caseErrors[key]);
  if (!caseForm.entity_id) {
    caseErrors.entity_id = 'Entity is required.';
  }
  if (!caseForm.employee_id) {
    caseErrors.employee_id = 'Employee is required.';
  }
  if (!caseForm.performance_period_id) {
    caseErrors.performance_period_id = 'Period is required.';
  }
  if (!caseForm.case_type_lookup_value_id) {
    caseErrors.case_type = 'Condition is required.';
  }
  if (!caseForm.start_date) {
    caseErrors.start_date = 'Start date is required.';
  }
  if (!caseForm.treatment_lookup_value_id) {
    caseErrors.treatment = 'Treatment is required.';
  }
  const dateErrors = checkCaseDates(caseForm.performance_period_id, caseForm.start_date, caseForm.end_date);
  if (dateErrors.start_date && !caseErrors.start_date) caseErrors.start_date = dateErrors.start_date;
  if (dateErrors.end_date) caseErrors.end_date = dateErrors.end_date;
  const absenceError = checkDecimalField(caseForm.absence_days, 'Absence days', 5, 1);
  if (absenceError) caseErrors.absence_days = absenceError;
  const monthsError = checkDecimalField(caseForm.qualifying_service_months, 'Service months', 3, 1);
  if (monthsError) caseErrors.qualifying_service_months = monthsError;
  if (
    caseForm.employee_id
    && caseForm.performance_period_id
    && caseForm.case_type_lookup_value_id
    && caseForm.start_date
    && isDuplicateCase(Number(caseForm.employee_id), Number(caseForm.performance_period_id), caseForm.case_type_lookup_value_id, caseForm.start_date)
  ) {
    caseErrors.start_date = 'An active case for this employee, period, condition, and start date already exists.';
  }
  if (Object.keys(caseErrors).length > 0) {
    return;
  }
  if (needsPreviousOffice(caseForm.case_type_lookup_value_id, caseForm.treatment_lookup_value_id)) {
    expandCaseCreate();
    toast.info('Previous Office Details Needed', 'Add the previous office, score and reference on the full form.');
    return;
  }
  const performancePeriodId = Number(caseForm.performance_period_id);
  const caseId = nextCaseId();
  const caseCode = nextCaseCode(performancePeriodId);
  specialCasesStore.value.unshift({
    id: caseId,
    uuid: `psc-${caseId}`,
    code: caseCode,
    entity_id: Number(caseForm.entity_id),
    employee_id: Number(caseForm.employee_id),
    performance_period_id: performancePeriodId,
    case_type_lookup_value_id: caseForm.case_type_lookup_value_id as SpecialCaseType,
    case_state_lookup_value_id: 'registered',
    start_date: caseForm.start_date,
    end_date: caseForm.end_date || null,
    absence_days: parseDecimalField(caseForm.absence_days, 1),
    qualifying_service_months: parseDecimalField(caseForm.qualifying_service_months, 1),
    treatment_lookup_value_id: caseForm.treatment_lookup_value_id as CaseTreatment,
    previous_entity_id: null,
    previous_result_score: null,
    previous_result_reference: null,
    leave_request_id: null,
    employee_movement_id: null,
    evidence_note: null,
    applied_rule_note: null,
    registered_by_employee_id: currentEmployeeId.value,
    decided_by_employee_id: null,
    decided_at: null,
    workflow_id: null,
    evidence_attachments: [],
    user_id: currentEmployeeId.value,
    state: 'active'
  });
  recordPmsActivityChange({
    entityKind: 'special_case',
    recordId: caseId,
    action: `registered special case ${caseCode}`,
    category: 'edit'
  });
  caseModalOpen.value = false;
  toast.success('Special Case Registered', `${caseCode} saved.`);
}

function expandCaseCreate() {
  const query: Record<string, string> = {};
  if (caseForm.entity_id) {
    query.entity_id = String(caseForm.entity_id);
  }
  if (caseForm.employee_id) {
    query.employee_id = caseForm.employee_id;
  }
  if (caseForm.performance_period_id) {
    query.performance_period_id = caseForm.performance_period_id;
  }
  if (caseForm.case_type_lookup_value_id) {
    query.case_type_lookup_value_id = caseForm.case_type_lookup_value_id;
  }
  if (caseForm.start_date) {
    query.start_date = caseForm.start_date;
  }
  if (caseForm.end_date) {
    query.end_date = caseForm.end_date;
  }
  if (String(caseForm.absence_days).trim() !== '') {
    query.absence_days = String(caseForm.absence_days);
  }
  if (String(caseForm.qualifying_service_months).trim() !== '') {
    query.qualifying_service_months = String(caseForm.qualifying_service_months);
  }
  if (caseForm.treatment_lookup_value_id) {
    query.treatment_lookup_value_id = caseForm.treatment_lookup_value_id;
  }
  caseModalOpen.value = false;
  router.push({ path: '/pms/evaluation-exceptions/special-cases/create', query });
}

const casePath = (id: number) => `/pms/evaluation-exceptions/special-cases/${id}`;
const requestPath = (id: number) => `/pms/evaluation-exceptions/extension-requests/${id}`;

function withdrawCase(specialCase: PerformanceSpecialCase) {
  if (!canMoveCase(specialCase.case_state_lookup_value_id, 'cancelled')) {
    toast.error('Withdraw Not Allowed', 'Only an applied case can be withdrawn.');
    return;
  }
  specialCase.case_state_lookup_value_id = 'cancelled';
  recordPmsActivityChange({
    entityKind: 'special_case',
    recordId: specialCase.id,
    action: `withdrew applied case ${specialCase.code}`,
    category: 'status'
  });
  const effect = describeAppraisalEffect(specialCase.employee_id, specialCase.performance_period_id);
  toast.warning('Case Withdrawn', `${specialCase.code} is now Cancelled. Register a replacement case if the treatment should change.${effect ? ` ${effect}` : ''}`);
}

async function deleteCase(specialCase: PerformanceSpecialCase) {
  const blocker = getSpecialCaseDeleteBlocker(specialCase.id);
  if (blocker) {
    toast.error(`Cannot Delete ${specialCase.code}`, blocker);
    return;
  }
  if (await confirmDelete({ entityType: 'Special Case', entityName: specialCase.code })) {
    specialCasesStore.value = specialCasesStore.value
      .filter((specialCase2) => specialCase2.id !== specialCase.id);
    removePmsRecordActivityLogs('special_case', [specialCase.id]);
    selectedCaseIds.value = selectedCaseIds.value
      .filter((selectedCaseId) => selectedCaseId !== specialCase.id);
    toast.success('Case Deleted', `${specialCase.code} removed.`);
  }
}

async function deleteSelectedCases() {
  const picked = specialCasesStore.value.filter((specialCase) => selectedCaseIds.value.includes(specialCase.id));
  const matches = picked.filter((specialCase) => !getSpecialCaseDeleteBlocker(specialCase.id));
  const blocked = picked.length - matches.length;
  if (!matches.length) {
    toast.error('Nothing to Delete', 'Every selected case is applied, withdrawn or used by an appraisal.');
    return;
  }
  if (!await confirmDelete({ entityType: 'Special Cases', entityName: `${matches.length} selected case(s)`, count: matches.length })) {
    return;
  }
  const ids = new Set(matches.map((match) => match.id));
  specialCasesStore.value = specialCasesStore.value.filter((specialCase) => !ids.has(specialCase.id));
  removePmsRecordActivityLogs('special_case', ids);
  selectedCaseIds.value = [];
  toast.success(
    `Deleted ${matches.length} special case(s).`,
    blocked > 0 ? `${blocked} kept: applied, withdrawn or used by an appraisal.` : undefined
  );
}

function editCase(specialCase: PerformanceSpecialCase) {
  const lock = getSpecialCaseLockInfo(specialCase.id);
  if (lock.locked) {
    toast.error(`Cannot Edit ${specialCase.code}`, lock.reason);
    return;
  }
  router.push(`/pms/evaluation-exceptions/special-cases/${specialCase.id}/edit`);
}

function caseActions(specialCase: PerformanceSpecialCase): DropdownMenuItem[] {
  const items: DropdownMenuItem[] = [
    { key: 'view', label: 'View', icon: Eye, onClick: () => router.push(casePath(specialCase.id)) },
    { key: 'edit', label: 'Edit', icon: Edit2, onClick: () => editCase(specialCase) }
  ];
  if (specialCase.case_state_lookup_value_id === 'applied') {
    items.push({ key: 'withdraw', label: 'Withdraw', icon: Ban, tone: 'warning', onClick: () => withdrawCase(specialCase) });
  }
  // Delete stays clickable on locked and referenced cases so the click can explain why it is blocked.
  items.push({ key: 'delete', label: 'Delete', icon: Trash2, tone: 'danger', onClick: () => deleteCase(specialCase) });
  return items;
}

const requestSearch = ref('');
const requestFilterPeriod = ref('');
const requestFilterStatus = ref('');
const requestSortKey = ref('code');
const requestSortOrder = ref<'asc' | 'desc'>('desc');
const requestPage = ref(1);
const requestPerPage = ref(10);
const selectedRequestIds = ref<number[]>([]);

const requestColumns = ref<ColumnDef[]>([
  { key: 'request', label: 'Request', visible: true, sortable: true, hideable: false },
  { key: 'period', label: 'Period', visible: true, sortable: false },
  { key: 'requester', label: 'Requested By', visible: true, sortable: false },
  { key: 'scope', label: 'Scope', visible: true, sortable: false },
  { key: 'requested_until', label: 'Asked Until', visible: true, sortable: true },
  { key: 'granted_until', label: 'Granted Until', visible: true, sortable: true },
  { key: 'status', label: 'Status', visible: true, sortable: true },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false }
]);

const requestSortOptions: SortOption[] = [
  { key: 'code', label: 'Code' },
  { key: 'requested_until', label: 'Asked Until' },
  { key: 'status', label: 'Status' }
];

const requestStatusFilterOptions = [{ value: '', label: 'All Statuses' }, ...requestStateOptions];
const requestFilterCount = computed(() => [requestFilterPeriod.value, requestFilterStatus.value].filter(Boolean).length);

function clearRequestFilters() {
  requestFilterPeriod.value = '';
  requestFilterStatus.value = '';
  requestPage.value = 1;
}

const filteredRequests = computed(() => {
  const query = requestSearch.value.trim().toLowerCase();
  const matches = extensionRequestsStore.value.filter((extensionRequest) => {
    if (
      requestFilterPeriod.value && String(extensionRequest.performance_period_id) !== requestFilterPeriod.value
      || requestFilterStatus.value && extensionRequest.request_state_lookup_value_id !== requestFilterStatus.value
    ) {
      return false;
    }
    if (!query) {
      return true;
    }
    const employee = findEmployee(extensionRequest.requested_by_employee_id);
    return (
      extensionRequest.code.toLowerCase().includes(query)
      || extensionRequest.reason.toLowerCase().includes(query)
      || (employee?.name.toLowerCase().includes(query) ?? false)
      || extensionScopeLabel(extensionRequest).toLowerCase().includes(query)
    );
  });
  const direction = requestSortOrder.value === 'asc' ? 1 : -1;
  return [...matches]
    .sort((a, b) => requestSortKey.value === 'requested_until' ? a.requested_until.localeCompare(b.requested_until) * direction : requestSortKey.value === 'status' ? a.request_state_lookup_value_id.localeCompare(b.request_state_lookup_value_id) * direction : a.code.localeCompare(b.code) * direction);
});

const pagedRequests = computed(() => {
  const start = (requestPage.value - 1) * requestPerPage.value;
  return filteredRequests.value.slice(start, start + requestPerPage.value);
});

const isRequestColumnVisible = (key: string) =>
  requestColumns.value.find((requestColumn) => requestColumn.key === key)?.visible !== false;

function toggleRequestColumn(key: string) {
  const column = requestColumns.value.find((item) => item.key === key);
  if (column && column.hideable !== false) column.visible = !column.visible;
}

function toggleRequestSort(key: string) {
  if (requestSortKey.value === key) {
    requestSortOrder.value = requestSortOrder.value === 'asc' ? 'desc' : 'asc';
  } else {
    requestSortKey.value = key;
    requestSortOrder.value = 'asc';
  }
}

const allRequestsSelected = computed(() =>
  pagedRequests.value.length > 0
  && pagedRequests.value.every((request) => selectedRequestIds.value.includes(request.id))
);
const someRequestsSelected = computed(() =>
  pagedRequests.value.some((request) => selectedRequestIds.value.includes(request.id))
  && !allRequestsSelected.value
);

function toggleAllRequests(checked: boolean) {
  const pageIds = pagedRequests.value.map((request) => request.id);
  if (checked) {
    selectedRequestIds.value = Array.from(new Set([...selectedRequestIds.value, ...pageIds]));
  } else {
    selectedRequestIds.value = selectedRequestIds.value
      .filter((selectedRequestId) => !pageIds.includes(selectedRequestId));
  }
}

function toggleRequest(id: number, checked: boolean) {
  if (checked) {
    if (!selectedRequestIds.value.includes(id)) {
      selectedRequestIds.value.push(id);
    }
  } else {
    selectedRequestIds.value = selectedRequestIds.value
      .filter((selectedRequestId) => selectedRequestId !== id);
  }
}

/** Who an extension covers, split for the table: name on top, code (or entity) below. */
function scopeParts(request: EvaluationExtensionRequest): { name: string; sub: string } {
  if (request.employee_id) {
    const employee = findEmployee(request.employee_id);
    return { name: employee?.name ?? '—', sub: employee?.code ?? '' };
  }
  if (request.organization_unit_id) {
    const unit = findUnit(request.organization_unit_id);
    return { name: unit?.name ?? '—', sub: unit?.code ?? '' };
  }
  return { name: 'All Units', sub: entityName(request.entity_id) };
}

const requestModalOpen = ref(false);
const editingRequestId = ref<number | null>(null);
const requestErrors = reactive<Record<string, string>>({});

const requestForm = reactive({
  entity_id: '',
  performance_period_id: '',
  requested_by_employee_id: '',
  organization_unit_id: '',
  employee_id: '',
  requested_until: '',
  reason: ''
});

const editingRequest = computed(() =>
  extensionRequestsStore.value.find((request) => request.id === editingRequestId.value) ?? null
);

function openRequestCreate() {
  editingRequestId.value = null;
  requestForm.entity_id = '';
  requestForm.performance_period_id = '';
  requestForm.requested_by_employee_id = '';
  requestForm.organization_unit_id = '';
  requestForm.employee_id = '';
  requestForm.requested_until = '';
  requestForm.reason = '';
  Object.keys(requestErrors).forEach((key) => delete requestErrors[key]);
  requestModalOpen.value = true;
}

function editRequest(request: EvaluationExtensionRequest) {
  if (request.request_state_lookup_value_id !== 'submitted') {
    toast.error(
      `Cannot Edit ${request.code}`,
      getExtensionRequestLockInfo(request.id).reason || 'This request is already decided, so it can no longer be changed.'
    );
    return;
  }
  editingRequestId.value = request.id;
  requestForm.entity_id = String(request.entity_id);
  requestForm.performance_period_id = String(request.performance_period_id);
  requestForm.requested_by_employee_id = String(request.requested_by_employee_id);
  requestForm.organization_unit_id = request.organization_unit_id ? String(request.organization_unit_id) : '';
  requestForm.employee_id = request.employee_id ? String(request.employee_id) : '';
  requestForm.requested_until = request.requested_until;
  requestForm.reason = request.reason;
  Object.keys(requestErrors).forEach((key) => delete requestErrors[key]);
  requestModalOpen.value = true;
}

// Saved values stay listed while the entity is unchanged, even if they would no longer be offered.
const keepSaved = (value: number | null | undefined) =>
  editingRequest.value && String(editingRequest.value.entity_id) === requestForm.entity_id ? value : null;

const requestPeriodOptions = computed(() =>
  getExceptionPeriodOptions(requestForm.entity_id, keepSaved(editingRequest.value?.performance_period_id))
);
const requesterOptions = computed(() =>
  getExceptionEmployeeOptions(requestForm.entity_id, keepSaved(editingRequest.value?.requested_by_employee_id))
);
const requestUnitOptions = computed(() =>
  getExceptionUnitOptions(requestForm.entity_id, keepSaved(editingRequest.value?.organization_unit_id))
);
const requestEvaluateeOptions = computed(() =>
  getExceptionEmployeeOptions(
    requestForm.entity_id,
    requestForm.organization_unit_id === String(editingRequest.value?.organization_unit_id ?? '')
      ? keepSaved(editingRequest.value?.employee_id)
      : null,
    requestForm.organization_unit_id
  )
);

const requestDueDate = computed(() => evaluationDueDateOf(requestForm.performance_period_id));

function onRequestEntityChange() {
  if (!isOptionListed(requestPeriodOptions.value, requestForm.performance_period_id)) requestForm.performance_period_id = '';
  if (!isOptionListed(requesterOptions.value, requestForm.requested_by_employee_id)) requestForm.requested_by_employee_id = '';
  if (!isOptionListed(requestUnitOptions.value, requestForm.organization_unit_id)) requestForm.organization_unit_id = '';
  onRequestUnitChange();
}

function onRequestUnitChange() {
  if (!isOptionListed(requestEvaluateeOptions.value, requestForm.employee_id)) requestForm.employee_id = '';
}

function submitRequest() {
  Object.keys(requestErrors).forEach((key) => delete requestErrors[key]);
  if (!requestForm.entity_id) {
    requestErrors.entity_id = 'Entity is required.';
  }
  if (!requestForm.performance_period_id) {
    requestErrors.performance_period_id = 'Period is required.';
  }
  if (!requestForm.requested_by_employee_id) {
    requestErrors.requested_by = 'Requester is required.';
  }
  if (!requestForm.requested_until) {
    requestErrors.requested_until = 'Requested deadline is required.';
  } else if (requestDueDate.value && requestForm.requested_until <= requestDueDate.value) {
    requestErrors.requested_until = `Must be after the evaluation due date (${formatDisplayDate(requestDueDate.value)}).`;
  }
  if (!requestForm.reason.trim()) {
    requestErrors.reason = 'Reason is required.';
  }
  if (Object.keys(requestErrors).length > 0) {
    return;
  }
  const performancePeriodId = Number(requestForm.performance_period_id);
  const current = editingRequest.value;
  if (current) {
    // Edit in place: the record keeps its id and code.
    current.entity_id = Number(requestForm.entity_id);
    current.performance_period_id = performancePeriodId;
    current.requested_by_employee_id = Number(requestForm.requested_by_employee_id);
    current.organization_unit_id = requestForm.organization_unit_id ? Number(requestForm.organization_unit_id) : null;
    current.employee_id = requestForm.employee_id ? Number(requestForm.employee_id) : null;
    current.reason = requestForm.reason.trim();
    current.requested_until = requestForm.requested_until;
    recordPmsActivityChange({
      entityKind: 'extension_request',
      recordId: current.id,
      action: `updated extension request ${current.code}`,
      category: 'edit'
    });
    requestModalOpen.value = false;
    toast.success('Extension Request Updated', `${current.code} saved.`);
    return;
  }
  const requestId = nextRequestId();
  const requestCode = nextRequestCode(performancePeriodId);
  extensionRequestsStore.value.unshift({
    id: requestId,
    uuid: `exr-${requestId}`,
    code: requestCode,
    entity_id: Number(requestForm.entity_id),
    performance_period_id: performancePeriodId,
    requested_by_employee_id: Number(requestForm.requested_by_employee_id),
    organization_unit_id: requestForm.organization_unit_id ? Number(requestForm.organization_unit_id) : null,
    employee_id: requestForm.employee_id ? Number(requestForm.employee_id) : null,
    reason: requestForm.reason.trim(),
    requested_until: requestForm.requested_until,
    request_state_lookup_value_id: 'submitted',
    granted_until: null,
    decided_by_employee_id: null,
    decided_at: null,
    decision_note: null,
    disciplinary_case_id: null,
    user_id: Number(requestForm.requested_by_employee_id),
    state: 'active'
  });
  recordPmsActivityChange({
    entityKind: 'extension_request',
    recordId: requestId,
    action: `submitted extension request ${requestCode}`,
    category: 'edit'
  });
  requestModalOpen.value = false;
  toast.success('Extension Requested', `${requestCode} submitted for decision.`);
}

async function deleteRequest(request: EvaluationExtensionRequest) {
  const blocker = getExtensionRequestDeleteBlocker(request.id);
  if (blocker) {
    toast.error(`Cannot Delete ${request.code}`, blocker);
    return;
  }
  if (await confirmDelete({ entityType: 'Extension Request', entityName: request.code })) {
    extensionRequestsStore.value = extensionRequestsStore.value
      .filter((extensionRequest) => extensionRequest.id !== request.id);
    removePmsRecordActivityLogs('extension_request', [request.id]);
    selectedRequestIds.value = selectedRequestIds.value
      .filter((selectedRequestId) => selectedRequestId !== request.id);
    toast.success('Request Deleted', `${request.code} removed.`);
  }
}

async function deleteSelectedRequests() {
  const picked = extensionRequestsStore.value.filter((item) => selectedRequestIds.value.includes(item.id));
  const deletable = picked.filter((item) => !getExtensionRequestDeleteBlocker(item.id));
  const blocked = picked.length - deletable.length;
  if (deletable.length === 0) {
    toast.error('Nothing to Delete', 'Every selected request is granted or used by an evaluation.');
    return;
  }
  const count = deletable.length;
  if (!(await confirmDelete({ entityType: count === 1 ? 'Extension Request' : 'Extension Requests', count }))) {
    return;
  }
  const ids = new Set(deletable.map((item) => item.id));
  extensionRequestsStore.value = extensionRequestsStore.value.filter((item) => !ids.has(item.id));
  removePmsRecordActivityLogs('extension_request', ids);
  selectedRequestIds.value = [];
  toast.success(
    `Deleted ${count} ${count === 1 ? 'extension request' : 'extension requests'}.`,
    blocked > 0 ? `${blocked} kept: granted or used by an evaluation.` : undefined
  );
}

function requestActions(request: EvaluationExtensionRequest): DropdownMenuItem[] {
  return [
    {
      key: 'view',
      label: request.request_state_lookup_value_id === 'submitted' ? 'Decide' : 'View',
      icon: Eye,
      onClick: () => router.push(requestPath(request.id))
    },
    { key: 'edit', label: 'Edit', icon: Edit2, onClick: () => editRequest(request) },
    // Delete stays clickable on granted and referenced requests so the click can explain why.
    { key: 'delete', label: 'Delete', icon: Trash2, tone: 'danger', onClick: () => deleteRequest(request) }
  ];
}

// The request detail page sends Edit here as ?tab=extensions&edit=<id>.
watch(
  () => route.query.edit,
  (editId) => {
    const request = extensionRequestsStore.value.find((item) => item.id === Number(editId));
    if (!editId || !request) {
      return;
    }
    router.replace({ query: { tab: 'extensions' } });
    // The modal closes itself on a path change, so open it once that has settled.
    nextTick(() => editRequest(request));
  },
  { immediate: true }
);

watch(activeTab, () => {
  selectedCaseIds.value = [];
  selectedRequestIds.value = [];
});

// Pages are kept alive, so this runs on every visit, not only the first.
onActivated(() => {
  expireLapsedExtensions();
});
</script>

<template>
  <div class="list-page">
    <AppBreadcrumb :items="[{ label: 'Evaluation Exceptions' }]" :noMargin="true" />
    <BaseTabs v-model="activeTab" :tabs="tabs" type="rounded" size="sm" />
    <template v-if="activeTab === 'special_cases'">
      <AppDataTable
        title="Special Cases"
        subtitle="Leave, transfer and service conditions that change how a period appraisal is treated."
        v-model:searchQuery="caseSearch"
        :columns="caseColumns"
        v-model:currentSort="caseSortKey"
        v-model:sortOrder="caseSortOrder"
        v-model:currentPage="casePage"
        v-model:perPage="casePerPage"
        searchPlaceholder="Search case..."
        :sortOptions="caseSortOptions"
        :totalEntries="filteredCases.length"
        :filterCount="caseFilterCount"
        :showSort="true"
        cellDensity="compact"
        headerColor="gray"
        @toggleColumn="toggleCaseColumn"
        @resetFilter="clearCaseFilters"
      >
        <template #actions>
          <AppButton variant="primary" size="md" @click="openCaseCreate">
            <template #icon-left><Plus :size="15" /></template>
            Create Case
          </AppButton>
        </template>
        <template #filter-panel>
          <div class="filter-panel-grid">
            <FormSelect
              v-model="caseFilterPeriod"
              label="Period"
              placeholder="Select Period"
              :options="periodFilterOptions"
              :clearable="true"
              :teleport="true"
              @update:model-value="casePage = 1"
            />
            <FormSelect
              v-model="caseFilterStatus"
              label="Status"
              placeholder="Select Status"
              :options="caseStatusFilterOptions"
              :clearable="true"
              :teleport="true"
              @update:model-value="casePage = 1"
            />
          </div>
          <div v-if="caseFilterCount > 0" class="filter-panel-footer">
            <AppButton variant="secondary-gray" size="sm" @click="clearCaseFilters">Reset Filters</AppButton>
          </div>
        </template>
        <template #default>
          <table class="erp-table">
            <thead>
              <tr>
                <th class="th-checkbox">
                  <FormCheckbox :model-value="allCasesSelected" :indeterminate="someCasesSelected" size="sm" aria-label="Select all rows on page" @update:model-value="(checked) => toggleAllCases(Boolean(checked))" />
                </th>
                <th class="th-row-num">#</th>
                <th class="th-lead">
                  <div class="lead-cell-wrap">
                    <button type="button" class="th-sort-btn" @click="toggleCaseSort('code')">
                      <span>Case</span>
                      <ArrowUp v-if="caseSortKey === 'code' && caseSortOrder === 'asc'" :size="16" class="th-sort-icon" />
                      <ArrowDown v-else-if="caseSortKey === 'code' && caseSortOrder === 'desc'" :size="16" class="th-sort-icon" />
                    </button>
                  </div>
                </th>
                <th v-if="isCaseColumnVisible('employee')">Employee</th>
                <th v-if="isCaseColumnVisible('period')">Period</th>
                <th v-if="isCaseColumnVisible('condition')">Condition</th>
                <th v-if="isCaseColumnVisible('service')">Service</th>
                <th v-if="isCaseColumnVisible('treatment')">Treatment</th>
                <th v-if="isCaseColumnVisible('status')">
                  <button type="button" class="th-sort-btn" @click="toggleCaseSort('status')">
                    <span>Status</span>
                    <ArrowUp v-if="caseSortKey === 'status' && caseSortOrder === 'asc'" :size="16" class="th-sort-icon" />
                    <ArrowDown v-else-if="caseSortKey === 'status' && caseSortOrder === 'desc'" :size="16" class="th-sort-icon" />
                  </button>
                </th>
                <th class="th-actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="pagedCases.length === 0">
                <td colspan="10" class="td-empty">No special cases match your filters.</td>
              </tr>
              <tr
                v-for="(specialCase, rowIndex) in pagedCases"
                :key="specialCase.id"
                class="tr-clickable"
                :class="{ 'row-selected': selectedCaseIds.includes(specialCase.id) }"
                @click="router.push(casePath(specialCase.id))"
              >
                <td class="td-checkbox" @click.stop>
                  <FormCheckbox :model-value="selectedCaseIds.includes(specialCase.id)" size="sm" :aria-label="`Select ${specialCase.code}`" @update:model-value="toggleCase(specialCase.id, Boolean($event))" />
                </td>
                <td class="td-row-num tabular-nums">{{ (casePage - 1) * casePerPage + rowIndex + 1 }}</td>
                <td class="td-lead">
                  <div class="lead-cell-wrap">
                    <div class="cell-stack">
                      <span class="cell-primary tabular-nums">{{ specialCase.code }}</span>
                      <span class="cell-sub tabular-nums">{{ formatDisplayDate(specialCase.start_date) }}</span>
                    </div>
                  </div>
                </td>
                <td v-if="isCaseColumnVisible('employee')">
                  <div class="cell-stack">
                    <span class="cell-primary">{{ findEmployee(specialCase.employee_id)?.name || '—' }}</span>
                    <span class="cell-sub tabular-nums">{{ findEmployee(specialCase.employee_id)?.code || '' }}</span>
                  </div>
                </td>
                <td v-if="isCaseColumnVisible('period')">
                  <span class="cell-primary cell-code">{{ findPeriod(specialCase.performance_period_id)?.code || '—' }}</span>
                </td>
                <td v-if="isCaseColumnVisible('condition')">
                  <span class="cell-primary">{{ caseTypeLabel(specialCase.case_type_lookup_value_id) }}</span>
                </td>
                <td v-if="isCaseColumnVisible('service')" class="tabular-nums">
                  <div class="cell-stack">
                    <span class="cell-primary">
                      {{ specialCase.qualifying_service_months !== null ? `${formatOneDecimal(specialCase.qualifying_service_months)} months` : '—' }}
                    </span>
                    <span v-if="specialCase.absence_days !== null" class="cell-sub">
                      {{ formatOneDecimal(specialCase.absence_days) }} days lost
                    </span>
                  </div>
                </td>
                <td v-if="isCaseColumnVisible('treatment')">
                  <span class="cell-primary">{{ treatmentLabel(specialCase.treatment_lookup_value_id) }}</span>
                </td>
                <td v-if="isCaseColumnVisible('status')">
                  <BaseBadge
                    clickable
                    title="Click to change status"
                    @click.stop="openCaseStatusMenu(specialCase, router)"
                    :color="caseStateColor(specialCase.case_state_lookup_value_id)" size="sm">
                    {{ caseStateLabel(specialCase.case_state_lookup_value_id) }}
                  </BaseBadge>
                </td>
                <td class="td-actions" @click.stop>
                  <BaseDropdownMenu :items="caseActions(specialCase)" align="right">
                    <template #trigger="{ toggle }">
                      <button type="button" class="btn-action-dots" aria-label="Case actions" @click="toggle">
                        <MoreVertical :size="18" />
                      </button>
                    </template>
                  </BaseDropdownMenu>
                </td>
              </tr>
            </tbody>
          </table>
        </template>
      </AppDataTable>
      <TableFloatingBar
      :show="selectedCaseIds.length > 0"
      :selectedCount="selectedCaseIds.length"
      :totalCount="filteredCases.length"
      :showChangeStatus="false"
      :showActivate="false"
      :showDeactivate="false"
      :showDuplicate="false"
      :showEdit="false"
      :showExport="false"
      :showMore="false"
      @selectAll="selectedCaseIds = filteredCases.map((item) => item.id)"
      @delete="deleteSelectedCases"
      @close="selectedCaseIds = []"
      @clear="selectedCaseIds = []"
    />
    </template>
    <AppDataTable
      v-else
      title="Extension Requests"
      subtitle="Requests to reopen an expired evaluation window for an entity, unit or employee."
      v-model:searchQuery="requestSearch"
      :columns="requestColumns"
      v-model:currentSort="requestSortKey"
      v-model:sortOrder="requestSortOrder"
      v-model:currentPage="requestPage"
      v-model:perPage="requestPerPage"
      searchPlaceholder="Search request..."
      :sortOptions="requestSortOptions"
      :totalEntries="filteredRequests.length"
      :filterCount="requestFilterCount"
      :showSort="true"
      cellDensity="compact"
      headerColor="gray"
      @toggleColumn="toggleRequestColumn"
      @resetFilter="clearRequestFilters"
    >
      <template #actions>
        <AppButton variant="primary" size="md" @click="openRequestCreate">
          <template #icon-left><Plus :size="15" /></template>
          Create Request
        </AppButton>
      </template>
      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect
            v-model="requestFilterPeriod"
            label="Period"
            placeholder="Select Period"
            :options="periodFilterOptions"
            :clearable="true"
            :teleport="true"
            @update:model-value="requestPage = 1"
          />
          <FormSelect
            v-model="requestFilterStatus"
            label="Status"
            placeholder="Select Status"
            :options="requestStatusFilterOptions"
            :clearable="true"
            :teleport="true"
            @update:model-value="requestPage = 1"
          />
        </div>
        <div v-if="requestFilterCount > 0" class="filter-panel-footer">
          <AppButton variant="secondary-gray" size="sm" @click="clearRequestFilters">Reset Filters</AppButton>
        </div>
      </template>
      <template #default>
        <table class="erp-table">
          <thead>
            <tr>
              <th class="th-checkbox">
                <FormCheckbox :model-value="allRequestsSelected" :indeterminate="someRequestsSelected" size="sm" aria-label="Select all rows on page" @update:model-value="(checked) => toggleAllRequests(Boolean(checked))" />
              </th>
              <th class="th-row-num">#</th>
              <th class="th-lead">
                <div class="lead-cell-wrap">
                  <button type="button" class="th-sort-btn" @click="toggleRequestSort('code')">
                    <span>Request</span>
                    <ArrowUp v-if="requestSortKey === 'code' && requestSortOrder === 'asc'" :size="16" class="th-sort-icon" />
                    <ArrowDown v-else-if="requestSortKey === 'code' && requestSortOrder === 'desc'" :size="16" class="th-sort-icon" />
                  </button>
                </div>
              </th>
              <th v-if="isRequestColumnVisible('period')">Period</th>
              <th v-if="isRequestColumnVisible('requester')">Requested By</th>
              <th v-if="isRequestColumnVisible('scope')">Scope</th>
              <th v-if="isRequestColumnVisible('requested_until')">
                <button type="button" class="th-sort-btn" @click="toggleRequestSort('requested_until')">
                  <span>Asked Until</span>
                  <ArrowUp v-if="requestSortKey === 'requested_until' && requestSortOrder === 'asc'" :size="16" class="th-sort-icon" />
                  <ArrowDown v-else-if="requestSortKey === 'requested_until' && requestSortOrder === 'desc'" :size="16" class="th-sort-icon" />
                </button>
              </th>
              <th v-if="isRequestColumnVisible('granted_until')">Granted Until</th>
              <th v-if="isRequestColumnVisible('status')">
                <button type="button" class="th-sort-btn" @click="toggleRequestSort('status')">
                  <span>Status</span>
                  <ArrowUp v-if="requestSortKey === 'status' && requestSortOrder === 'asc'" :size="16" class="th-sort-icon" />
                  <ArrowDown v-else-if="requestSortKey === 'status' && requestSortOrder === 'desc'" :size="16" class="th-sort-icon" />
                </button>
              </th>
              <th class="th-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="pagedRequests.length === 0">
              <td colspan="10" class="td-empty">No extension requests match your filters.</td>
            </tr>
            <tr
              v-for="(request, rowIndex) in pagedRequests"
              :key="request.id"
              class="tr-clickable"
              :class="{ 'row-selected': selectedRequestIds.includes(request.id) }"
              @click="router.push(requestPath(request.id))"
            >
              <td class="td-checkbox" @click.stop>
                <FormCheckbox :model-value="selectedRequestIds.includes(request.id)" size="sm" :aria-label="`Select ${request.code}`" @update:model-value="toggleRequest(request.id, Boolean($event))" />
              </td>
              <td class="td-row-num tabular-nums">{{ (requestPage - 1) * requestPerPage + rowIndex + 1 }}</td>
              <td class="td-lead">
                <div class="lead-cell-wrap">
                  <div class="cell-stack">
                    <span class="cell-primary tabular-nums">{{ request.code }}</span>
                    <span class="cell-sub cell-truncate">{{ request.reason }}</span>
                  </div>
                </div>
              </td>
              <td v-if="isRequestColumnVisible('period')">
                <span class="cell-primary cell-code">{{ findPeriod(request.performance_period_id)?.code || '—' }}</span>
              </td>
              <td v-if="isRequestColumnVisible('requester')">
                <div class="cell-stack">
                  <span class="cell-primary">
                    {{ findEmployee(request.requested_by_employee_id)?.name || '—' }}
                  </span>
                  <span class="cell-sub">
                    {{ findEmployee(request.requested_by_employee_id)?.title || '' }}
                  </span>
                </div>
              </td>
              <td v-if="isRequestColumnVisible('scope')">
                <div class="cell-stack">
                  <span class="cell-primary">{{ scopeParts(request).name }}</span>
                  <span class="cell-sub tabular-nums">{{ scopeParts(request).sub }}</span>
                </div>
              </td>
              <td v-if="isRequestColumnVisible('requested_until')" class="tabular-nums">
                {{ formatDisplayDate(request.requested_until) }}
              </td>
              <td v-if="isRequestColumnVisible('granted_until')" class="tabular-nums">
                {{ request.granted_until ? formatDisplayDate(request.granted_until) : '—' }}
              </td>
              <td v-if="isRequestColumnVisible('status')">
                <BaseBadge
                  clickable
                  title="Click to change status"
                  @click.stop="openExtensionStatusMenu(request, router)"
                  :color="requestStateColor(request.request_state_lookup_value_id)"
                  size="sm"
                >
                  {{ requestStateLabel(request.request_state_lookup_value_id) }}
                </BaseBadge>
              </td>
              <td class="td-actions" @click.stop>
                <BaseDropdownMenu :items="requestActions(request)" align="right">
                  <template #trigger="{ toggle }">
                    <button type="button" class="btn-action-dots" aria-label="Extension actions" @click="toggle">
                      <MoreVertical :size="18" />
                    </button>
                  </template>
                </BaseDropdownMenu>
              </td>
            </tr>
          </tbody>
        </table>
      </template>
    </AppDataTable>
    <TableFloatingBar
      :show="activeTab === 'extensions' && selectedRequestIds.length > 0"
      :selectedCount="selectedRequestIds.length"
      :totalCount="filteredRequests.length"
      :showChangeStatus="false"
      :showActivate="false"
      :showDeactivate="false"
      :showDuplicate="false"
      :showEdit="false"
      :showExport="false"
      :showMore="false"
      @selectAll="selectedRequestIds = filteredRequests.map((item) => item.id)"
      @delete="deleteSelectedRequests"
      @close="selectedRequestIds = []"
      @clear="selectedRequestIds = []"
    />
    <QuickCreateModal
      v-model:show="caseModalOpen"
      title="Create Special Case"
      submitLabel="Save"
      :showExpand="true"
      @submit="submitCase"
      @expand="expandCaseCreate"
    >
      <div class="modal-grid-2">
        <FormEntitySelect
          v-model="caseForm.entity_id"
          :options="exceptionEntityOptions"
          @update:model-value="onCaseEntityChange"
          label="Entity"
          placeholder="Select Entity"
          required
          :error="caseErrors.entity_id"
        />
        <FormSelect
          v-model="caseForm.employee_id"
          label="Employee"
          placeholder="Select Employee"
          required
          :options="caseEmployeeOptions"
          :error="caseErrors.employee_id"
        />
        <FormSelect
          v-model="caseForm.performance_period_id"
          label="Period"
          placeholder="Select Period"
          required
          :options="casePeriodOptions"
          :error="caseErrors.performance_period_id"
        />
        <FormSelect
          v-model="caseForm.case_type_lookup_value_id"
          label="Condition"
          placeholder="Select Condition"
          required
          :options="caseTypeOptions"
          :error="caseErrors.case_type"
        />
        <FormInput
          v-model="caseForm.start_date"
          type="date"
          label="Start Date"
          required
          :error="caseErrors.start_date"
        />
        <FormInput
          v-model="caseForm.end_date"
          type="date"
          label="End Date"
          hint="Leave blank if still running."
          :error="caseErrors.end_date"
        />
        <FormInput
          v-model="caseForm.absence_days"
          type="number"
          label="Absence Days"
          :error="caseErrors.absence_days"
        />
        <FormInput
          v-model="caseForm.qualifying_service_months"
          type="number"
          label="Service Months"
          :hint="serviceMonthsHint(caseForm.performance_period_id, caseForm.qualifying_service_months)"
          :error="caseErrors.qualifying_service_months"
        />
        <FormSelect
          v-model="caseForm.treatment_lookup_value_id"
          label="Treatment"
          placeholder="Select Treatment"
          required
          :options="treatmentOptions"
          :error="caseErrors.treatment"
        />
      </div>
    </QuickCreateModal>
    <QuickCreateModal
      v-model:show="requestModalOpen"
      :title="editingRequest ? `Edit ${editingRequest.code}` : 'Create Extension Request'"
      submitLabel="Save"
      :showExpand="false"
      @submit="submitRequest"
    >
      <div class="modal-grid-2">
        <FormEntitySelect
          v-model="requestForm.entity_id"
          :options="exceptionEntityOptions"
          @update:model-value="onRequestEntityChange"
          label="Entity"
          placeholder="Select Entity"
          required
          :error="requestErrors.entity_id"
        />
        <FormSelect
          v-model="requestForm.performance_period_id"
          label="Period"
          placeholder="Select Period"
          required
          :options="requestPeriodOptions"
          :error="requestErrors.performance_period_id"
        />
        <FormSelect
          v-model="requestForm.requested_by_employee_id"
          label="Requested By"
          placeholder="Select Employee"
          required
          :options="requesterOptions"
          :error="requestErrors.requested_by"
        />
        <FormInput
          v-model="requestForm.requested_until"
          type="date"
          label="Requested Until"
          required
          :hint="requestDueDate ? `Evaluation was due ${formatDisplayDate(requestDueDate)}.` : ''"
          :error="requestErrors.requested_until"
        />
        <FormSelect
          v-model="requestForm.organization_unit_id"
          @update:model-value="onRequestUnitChange"
          label="Unit"
          placeholder="Select Unit"
          clearable
          :options="requestUnitOptions"
          hint="Leave blank for all units."
        />
        <FormSelect
          v-model="requestForm.employee_id"
          label="Evaluatee"
          placeholder="Select Employee"
          clearable
          :options="requestEvaluateeOptions"
          hint="Optional: limit the extension to one person."
        />
      </div>
      <FormTextarea
        v-model="requestForm.reason"
        label="Reason"
        required
        :rows="3"
        :error="requestErrors.reason"
      />
    </QuickCreateModal>
  </div>
</template>

<style scoped>
.list-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  width: 100%;
}

/* Eight columns must fit a 1366px laptop without a horizontal scrollbar. */
.erp-table thead th:not(.th-lead, .th-checkbox, .th-row-num),
.erp-table tbody td:not(.td-lead, .td-checkbox, .td-row-num) {
  padding-left: 10px !important;
  padding-right: 10px !important;
}

.lead-cell-wrap {
  display: inline-flex;
  align-items: center;
  gap: 12px;
}

.th-sort-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0;
  border: none;
  background: transparent;
  font: inherit;
  color: inherit;
  cursor: pointer;
}

.th-sort-icon {
  color: var(--alias-color-icon-secondary);
}

.filter-panel-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 14px 16px;
  width: 100%;
}

.filter-panel-footer {
  display: flex;
  justify-content: flex-end;
  width: 100%;
}

.cell-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.cell-primary {
  color: var(--alias-color-text-secondary);
  font-size: var(--qmt-font-size-sm);
  font-weight: 500;
}

.cell-sub {
  color: var(--alias-color-text-tertiary);
  font-size: var(--qmt-font-size-xs);
}

.cell-truncate {
  max-width: 150px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tr-clickable {
  cursor: pointer;
}

.tr-clickable.row-selected td {
  background-color: var(--alias-color-background-primary);
}

.td-empty {
  text-align: left;
  padding: 32px 24px !important;
  color: var(--alias-color-text-tertiary);
  font-size: var(--qmt-font-size-sm);
}

.modal-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 16px;
}

@media (max-width: 960px) {
  .modal-grid-2 {
    grid-template-columns: 1fr;
  }
}
.erp-table .tabular-nums,
.erp-table .cell-code {
  white-space: nowrap;
}
</style>
