<script setup lang="ts">
import { ref, reactive, computed, watch, onMounted } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { Info, ListFilter } from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import BaseTabs, { type BaseTabItem } from '../../components/common/navigation/BaseTabs.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import DynamicSubTable, { type DynamicTableColumn } from '../../components/common/tables/DynamicSubTable.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect, { type SelectOption } from '../../components/common/forms/FormSelect.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import {
  fieldProblems,
  focusProblemTarget,
  rowTargets,
  useProblemChecklist,
  type ChecklistProblem
} from '../../composables/useProblemChecklist';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';
import {
  leaveTypesData,
  getPolicyById,
  createLeavePolicy,
  updateLeavePolicy,
  type LeavePolicyRuleRecord
} from './leavePolicyData';

const router = useRouter();
const route = useRoute();
const { toast } = useToast();

const editId = computed<number | null>(() => {
  const raw = route.query.editId ?? route.params.id;
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : null;
});
const isEditMode = computed(() => editId.value !== null);
const existingPolicy = computed(() => (editId.value ? getPolicyById(editId.value) ?? null : null));

const isSaved = ref(false);
const isHydrating = ref(false);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Leave Policies', to: '/hr/leave-policies' },
  {
    label: isEditMode.value && existingPolicy.value
      ? `Edit · ${existingPolicy.value.code}`
      : 'Create Leave Policy'
  }
]);

// ─── Primary Pill Tabs (Figma 7009:113592 / 7009:113792) ───
type PolicyTabKey = 'details' | 'rules';
const activeTab = ref<PolicyTabKey>('details');

const policyTabs = computed<BaseTabItem<PolicyTabKey>[]>(() => [
  { id: 'details', label: 'Policy Detail', icon: Info },
  { id: 'rules', label: 'Leave Policy Rules', icon: ListFilter }
]);

// ─── Reference Options ───
const entityOptions: SelectOption[] = [
  { value: 3, label: 'Haleta Corporate Headquarters' },
  { value: 7, label: 'Bole Commercial Branch' },
  { value: 9, label: 'Bahir Dar Regional Hub' },
  { value: 12, label: 'Piazza Retail Shop' },
  { value: 15, label: 'Gurd Shola Branch' }
];

const workCalendarOptions: Array<SelectOption & { weeklyHours: number }> = [
  { value: 1, label: 'Office Calendar', weeklyHours: 40 },
  { value: 2, label: 'Retail Calendar', weeklyHours: 48 },
  { value: 3, label: 'Regional Hub Calendar', weeklyHours: 48 }
];

const leaveTypeOptions = computed<SelectOption[]>(() =>
  leaveTypesData.value.map((lt) => ({ value: lt.id, label: lt.name }))
);

const accrualMethodOptions: SelectOption[] = [
  { value: 'per_service_year', label: 'Per Service Year (+1d)' },
  { value: 'annual_grant', label: 'Annual Grant' },
  { value: 'monthly_accrual', label: 'Monthly Accrual' },
  { value: 'fixed', label: 'Fixed Event Allocation' }
];

const roundingOptions: SelectOption[] = [
  { value: 'none', label: 'Exact Fractional Days' },
  { value: 'half_day', label: 'Half Day (0.5d)' },
  { value: 'full_day', label: 'Full Day (1.0d)' }
];

const genderEligibilityOptions: SelectOption[] = [
  { value: 'female', label: 'Female Staff Only' },
  { value: 'male', label: 'Male Staff Only' }
];

// ─── Tab 1: Master Policy Form State (Figma 7009:113578 — Unfilled by default) ───
const form = reactive<{
  name: string;
  code: string;
  entity_id: number | '';
  work_calendar_id: number | '';
  effective_from: string;
  effective_to: string;
  description: string;
}>({
  name: '',
  code: '',
  entity_id: '',
  work_calendar_id: '',
  effective_from: '',
  effective_to: '',
  description: ''
});

const fieldErrors = reactive<Record<string, string>>({});

function clearFieldError(key: string) {
  if (fieldErrors[key]) delete fieldErrors[key];
}

const handleNameBlur = () => {
  if (form.name.trim() && !form.code.trim()) {
    const slug = form.name
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');
    if (slug) form.code = `POL-${slug}`;
  }
};

// ─── Smart Statutory Defaults Dictionary ───
const statutoryDefaultsByCode: Record<string, Partial<LeavePolicyRuleRecord>> = {
  ANNUAL: {
    accrual_method: 'per_service_year',
    days_per_year: 16.0,
    extra_days_per_service_year: 1.0,
    max_days: 30.0,
    pay_percent: 100.0,
    min_service_months: 12,
    max_carry_forward_days: 10.0,
    carry_forward_expiry_months: 24,
    notice_days: 14,
    max_splits_per_year: 4,
    min_days_between_requests: null,
    rounding: 'half_day',
    gender: null,
    allow_negative_balance: false,
    allow_encashment: true,
    requires_attachment: false,
    allow_half_day: true
  },
  SICK: {
    accrual_method: 'annual_grant',
    days_per_year: 30.0,
    extra_days_per_service_year: 0.0,
    max_days: 180.0,
    pay_percent: 100.0,
    min_service_months: 1,
    max_carry_forward_days: 0.0,
    carry_forward_expiry_months: 0,
    notice_days: 0,
    max_splits_per_year: null,
    min_days_between_requests: null,
    rounding: 'full_day',
    gender: null,
    allow_negative_balance: false,
    allow_encashment: false,
    requires_attachment: true,
    allow_half_day: true
  },
  MATERNITY: {
    accrual_method: 'fixed',
    days_per_year: 120.0,
    extra_days_per_service_year: 0.0,
    max_days: 120.0,
    pay_percent: 100.0,
    min_service_months: 6,
    max_carry_forward_days: 0.0,
    carry_forward_expiry_months: 0,
    notice_days: 30,
    max_splits_per_year: 2,
    min_days_between_requests: null,
    rounding: 'full_day',
    gender: 'female',
    allow_negative_balance: false,
    allow_encashment: false,
    requires_attachment: true,
    allow_half_day: false
  },
  PATERNITY: {
    accrual_method: 'fixed',
    days_per_year: 5.0,
    extra_days_per_service_year: 0.0,
    max_days: 5.0,
    pay_percent: 100.0,
    min_service_months: 3,
    max_carry_forward_days: 0.0,
    carry_forward_expiry_months: 0,
    notice_days: 3,
    max_splits_per_year: 1,
    min_days_between_requests: null,
    rounding: 'full_day',
    gender: 'male',
    allow_negative_balance: false,
    allow_encashment: false,
    requires_attachment: false,
    allow_half_day: false
  },
  BEREAVEMENT: {
    accrual_method: 'fixed',
    days_per_year: 3.0,
    extra_days_per_service_year: 0.0,
    max_days: 3.0,
    pay_percent: 100.0,
    min_service_months: 0,
    max_carry_forward_days: 0.0,
    carry_forward_expiry_months: 0,
    notice_days: 0,
    max_splits_per_year: 2,
    min_days_between_requests: null,
    rounding: 'full_day',
    gender: null,
    allow_negative_balance: false,
    allow_encashment: false,
    requires_attachment: false,
    allow_half_day: false
  },
  STUDY: {
    accrual_method: 'annual_grant',
    days_per_year: 10.0,
    extra_days_per_service_year: 0.0,
    max_days: 10.0,
    pay_percent: 100.0,
    min_service_months: 12,
    max_carry_forward_days: 0.0,
    carry_forward_expiry_months: 0,
    notice_days: 14,
    max_splits_per_year: 2,
    min_days_between_requests: null,
    rounding: 'half_day',
    gender: null,
    allow_negative_balance: false,
    allow_encashment: false,
    requires_attachment: true,
    allow_half_day: true
  },
  UNPAID: {
    accrual_method: 'annual_grant',
    days_per_year: 30.0,
    extra_days_per_service_year: 0.0,
    max_days: 90.0,
    pay_percent: 0.0,
    min_service_months: 6,
    max_carry_forward_days: 0.0,
    carry_forward_expiry_months: 0,
    notice_days: 14,
    max_splits_per_year: null,
    min_days_between_requests: null,
    rounding: 'half_day',
    gender: null,
    allow_negative_balance: false,
    allow_encashment: false,
    requires_attachment: false,
    allow_half_day: true
  }
};

interface RuleDraftRow {
  id: number;
  uuid: string;
  leave_policy_id: number;
  leave_type_id: number | '';
  leave_type_name: string;
  leave_type_code: string;
  accrual_method: LeavePolicyRuleRecord['accrual_method'] | '';
  days_per_year: number | '';
  pay_percent: number;
  extra_days_per_service_year: number;
  max_days: number | '';
  min_service_months: number;
  max_carry_forward_days: number;
  carry_forward_expiry_months: number;
  allow_negative_balance: boolean;
  allow_encashment: boolean;
  requires_attachment: boolean;
  allow_half_day: boolean;
  rounding: LeavePolicyRuleRecord['rounding'];
  gender: 'male' | 'female' | '' | null;
  notice_days: number;
  max_splits_per_year: number | '';
  min_days_between_requests: number | '';
  state: 'active' | 'inactive';
  _appliedTypeId?: number | '';
  _lastAccrualMethod?: string;
  _lastHalfDay?: boolean;
}

function createDefaultRule(): RuleDraftRow {
  const uid = Date.now() + Math.floor(Math.random() * 10000);
  return {
    id: uid,
    uuid: `rul-draft-${uid}`,
    leave_policy_id: 0,
    leave_type_id: '',
    leave_type_name: '',
    leave_type_code: '',
    accrual_method: '',
    days_per_year: '',
    pay_percent: 100,
    extra_days_per_service_year: 0,
    max_days: '',
    min_service_months: 0,
    max_carry_forward_days: 0,
    carry_forward_expiry_months: 0,
    allow_negative_balance: false,
    allow_encashment: false,
    requires_attachment: false,
    allow_half_day: false,
    rounding: 'full_day',
    gender: '',
    notice_days: 0,
    max_splits_per_year: '',
    min_days_between_requests: '',
    state: 'active',
    _appliedTypeId: '',
    _lastAccrualMethod: '',
    _lastHalfDay: false
  };
}

const rules = ref<RuleDraftRow[]>([]);

const ruleColumns = computed<DynamicTableColumn[]>(() => [
  {
    key: 'leave_type_id',
    label: 'Leave Type',
    type: 'select',
    unique: true,
    options: leaveTypeOptions.value,
    placeholder: 'Select Type',
    minWidth: '205px'
  },
  {
    key: 'accrual_method',
    label: 'Accrual Method',
    type: 'select',
    options: accrualMethodOptions,
    placeholder: 'Select Method',
    minWidth: '200px'
  },
  {
    key: 'days_per_year',
    label: 'Days / Yr',
    type: 'number',
    min: 0,
    step: 0.5,
    width: '125px'
  },
  {
    key: 'pay_percent',
    label: 'Pay %',
    type: 'number',
    min: 0,
    max: 100,
    width: '115px'
  },
  {
    key: 'max_days',
    label: 'Max Days',
    type: 'number',
    min: 0,
    step: 0.5,
    width: '125px'
  }
]);

function applyStatutoryDefaultsForRow(row: RuleDraftRow) {
  const ltId = Number(row.leave_type_id);
  const chosenType = leaveTypesData.value.find((lt) => lt.id === ltId);
  if (!chosenType) return;

  row.leave_type_name = chosenType.name;
  row.leave_type_code = chosenType.code;
  const defaults = statutoryDefaultsByCode[(chosenType.code || '').toUpperCase()];
  if (defaults) {
    row.accrual_method = defaults.accrual_method ?? 'annual_grant';
    row.days_per_year = defaults.days_per_year ?? 10;
    row.extra_days_per_service_year = defaults.extra_days_per_service_year ?? 0;
    row.max_days = defaults.max_days ?? 30;
    row.pay_percent = defaults.pay_percent ?? (chosenType.is_paid ? 100 : 0);
    row.min_service_months = defaults.min_service_months ?? 0;
    row.max_carry_forward_days = defaults.max_carry_forward_days ?? 0;
    row.carry_forward_expiry_months = defaults.carry_forward_expiry_months ?? 0;
    row.notice_days = defaults.notice_days ?? 0;
    row.max_splits_per_year = defaults.max_splits_per_year ?? '';
    row.min_days_between_requests = defaults.min_days_between_requests ?? '';
    row.rounding = defaults.rounding ?? 'half_day';
    row.gender = defaults.gender ?? '';
    row.allow_negative_balance = defaults.allow_negative_balance ?? false;
    row.allow_encashment = defaults.allow_encashment ?? false;
    row.requires_attachment = defaults.requires_attachment ?? false;
    row.allow_half_day = defaults.allow_half_day ?? true;
  } else {
    row.accrual_method = row.accrual_method || 'annual_grant';
    row.days_per_year = row.days_per_year === '' ? 10 : row.days_per_year;
    row.pay_percent = chosenType.is_paid ? 100 : 0;
    row.requires_attachment = chosenType.requires_attachment;
  }
  row._lastAccrualMethod = row.accrual_method;
  row._lastHalfDay = row.allow_half_day;
}

watch(
  rules,
  (list) => {
    if (isHydrating.value) return;
    for (const row of list) {
      if (row.leave_type_id && row.leave_type_id !== row._appliedTypeId) {
        row._appliedTypeId = row.leave_type_id;
        applyStatutoryDefaultsForRow(row);
        continue;
      }
      if (row.accrual_method !== row._lastAccrualMethod) {
        if (row.accrual_method && row.accrual_method !== 'per_service_year') {
          row.extra_days_per_service_year = 0;
        }
        if (row.accrual_method === 'fixed' && row.days_per_year !== '') {
          row.max_days = Number(row.days_per_year || 0);
          row.max_carry_forward_days = 0;
          row.carry_forward_expiry_months = 0;
        }
        row._lastAccrualMethod = row.accrual_method;
      }
      if (row.allow_half_day !== row._lastHalfDay) {
        if (!row.allow_half_day && row.rounding === 'half_day') {
          row.rounding = 'full_day';
        } else if (row.allow_half_day && row.rounding === 'full_day') {
          row.rounding = 'half_day';
        }
        row._lastHalfDay = row.allow_half_day;
      }
    }
  },
  { deep: true }
);

// ─── Edit-Mode Baseline + Undo Change Support ───
const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  isHydrating,
  captureState: () => ({
    form: { ...form },
    rules: JSON.parse(JSON.stringify(rules.value))
  }),
  restoreState: (snap) => {
    Object.assign(form, snap.form);
    rules.value = JSON.parse(JSON.stringify(snap.rules));
  },
  onAfterUndo: () => {
    Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
    clearProblems();
    toast.info('Reverted unsaved changes.');
  }
});

function hydrateFromExisting() {
  if (!existingPolicy.value) return;
  const pol = existingPolicy.value;
  isHydrating.value = true;
  form.name = pol.name;
  form.code = pol.code;
  form.entity_id = pol.entity_id;
  form.work_calendar_id = pol.work_calendar_id;
  form.effective_from = pol.effective_from;
  form.effective_to = pol.effective_to || '';
  form.description = pol.description || '';
  rules.value = pol.rules.length
    ? pol.rules.map((r) => ({
        id: r.id,
        uuid: r.uuid,
        leave_policy_id: r.leave_policy_id,
        leave_type_id: r.leave_type_id,
        leave_type_name: r.leave_type_name,
        leave_type_code: r.leave_type_code,
        accrual_method: r.accrual_method,
        days_per_year: r.days_per_year,
        pay_percent: r.pay_percent,
        extra_days_per_service_year: r.extra_days_per_service_year,
        max_days: r.max_days,
        min_service_months: r.min_service_months,
        max_carry_forward_days: r.max_carry_forward_days,
        carry_forward_expiry_months: r.carry_forward_expiry_months,
        allow_negative_balance: r.allow_negative_balance,
        allow_encashment: r.allow_encashment,
        requires_attachment: r.requires_attachment,
        allow_half_day: r.allow_half_day,
        rounding: r.rounding,
        gender: r.gender ?? '',
        notice_days: r.notice_days,
        max_splits_per_year: r.max_splits_per_year ?? '',
        min_days_between_requests: r.min_days_between_requests ?? '',
        state: r.state,
        _appliedTypeId: r.leave_type_id,
        _lastAccrualMethod: r.accrual_method,
        _lastHalfDay: r.allow_half_day
      }))
    : [];
  isSaved.value = true;
  captureBaseline();
  isHydrating.value = false;
}

onMounted(() => {
  if (isEditMode.value && existingPolicy.value) {
    hydrateFromExisting();
  }
});

const handleClearForm = () => {
  isHydrating.value = true;
  form.name = '';
  form.code = '';
  form.entity_id = '';
  form.work_calendar_id = '';
  form.effective_from = '';
  form.effective_to = '';
  form.description = '';
  rules.value = [];
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  clearProblems();
  isSaved.value = false;
  isHydrating.value = false;
  toast.info('Form cleared.');
};

/** Reads the form only, so the checklist can run it on every edit. */
function collectErrors(): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!form.entity_id) errors.entity_id = 'Owning Entity is required.';
  if (!form.name.trim()) errors.name = 'Leave Policy Name is required.';
  if (!form.code.trim()) errors.code = 'Leave Policy Code is required.';
  if (!form.work_calendar_id) errors.work_calendar_id = 'Work Calendar is required.';
  if (!form.effective_from) errors.effective_from = 'Effective From is required.';
  return errors;
}

const isBlank = (value: unknown) => value === '' || value === null || value === undefined;

/** The first required cell still missing in a rule row; an untouched row is left out on save. */
function findRuleGap(row: RuleDraftRow): { key: string; text: string } | null {
  if (!row.leave_type_id) {
    const isUntouched = !row.accrual_method && isBlank(row.days_per_year) && isBlank(row.max_days);
    return isUntouched ? null : { key: 'leave_type_id', text: 'select a leave type' };
  }
  if (!row.accrual_method) return { key: 'accrual_method', text: 'select an accrual method' };
  if (isBlank(row.days_per_year)) return { key: 'days_per_year', text: 'enter the days per year' };
  if (isBlank(row.pay_percent)) return { key: 'pay_percent', text: 'enter the pay percent' };
  return null;
}

function collectProblems(): ChecklistProblem[] {
  const problems = fieldProblems(collectErrors(), () => (activeTab.value = 'details'));
  const goToRules = (...targets: string[]) => {
    activeTab.value = 'rules';
    focusProblemTarget(...targets);
  };

  let hasRuleGap = false;
  rules.value.forEach((row, idx) => {
    const gap = findRuleGap(row);
    if (!gap) return;
    hasRuleGap = true;
    problems.push({
      id: `rule-${row.id}`,
      text: `Line ${idx + 1}: ${gap.text}.`,
      go: () => goToRules(...rowTargets('rules', idx, gap.key))
    });
  });
  if (!hasRuleGap && !rules.value.some((r) => Boolean(r.leave_type_id))) {
    problems.push({
      id: 'rules-none',
      text: 'Add at least one leave policy rule.',
      go: () => goToRules('[data-problem="rules"] .bottom-bar-left', '[data-problem="rules"]')
    });
  }
  return problems;
}

const {
  items: problemItems,
  isOpen: hasProblems,
  check: checkProblems,
  clear: clearProblems,
  goTo: goToProblem
} = useProblemChecklist(collectProblems);

const handleSavePolicy = () => {
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  Object.assign(fieldErrors, collectErrors());
  if (!checkProblems()) return;

  const populatedRules = rules.value.filter((r) => Boolean(r.leave_type_id));

  const selectedEntity = entityOptions.find((e) => e.value === form.entity_id);
  const selectedCal = workCalendarOptions.find((c) => c.value === form.work_calendar_id);

  const mappedRules: LeavePolicyRuleRecord[] = populatedRules.map((r) => {
    const lt = leaveTypesData.value.find((t) => t.id === Number(r.leave_type_id));
    return {
      id: r.id,
      uuid: r.uuid,
      leave_policy_id: editId.value || 0,
      leave_type_id: Number(r.leave_type_id),
      leave_type_name: lt?.name || r.leave_type_name || 'Leave',
      leave_type_code: lt?.code || r.leave_type_code || 'LEAVE',
      entity_id: Number(form.entity_id),
      entity_name: selectedEntity?.label || 'Haleta Corporate Headquarters',
      pay_percent: Number(r.pay_percent || 0),
      accrual_method: (r.accrual_method || 'annual_grant') as LeavePolicyRuleRecord['accrual_method'],
      days_per_year: Number(r.days_per_year || 0),
      extra_days_per_service_year: Number(r.extra_days_per_service_year || 0),
      max_days: Number(r.max_days || 0),
      min_service_months: Number(r.min_service_months || 0),
      max_carry_forward_days: Number(r.max_carry_forward_days || 0),
      carry_forward_expiry_months: Number(r.carry_forward_expiry_months || 0),
      allow_negative_balance: Boolean(r.allow_negative_balance),
      allow_encashment: Boolean(r.allow_encashment),
      requires_attachment: Boolean(r.requires_attachment),
      allow_half_day: Boolean(r.allow_half_day),
      rounding: r.rounding || 'full_day',
      gender: (r.gender || null) as 'male' | 'female' | null,
      notice_days: Number(r.notice_days || 0),
      max_splits_per_year: r.max_splits_per_year === '' ? null : Number(r.max_splits_per_year),
      min_days_between_requests:
        r.min_days_between_requests === '' ? null : Number(r.min_days_between_requests),
      state: r.state || 'active'
    };
  });

  const payload = {
    name: form.name,
    code: form.code,
    entity_id: Number(form.entity_id || 3),
    entity_name: selectedEntity?.label || 'Haleta Corporate Headquarters',
    work_calendar_id: Number(form.work_calendar_id),
    work_calendar_name: selectedCal?.label || 'Office Calendar',
    calendar_weekly_hours: (selectedCal as any)?.weeklyHours || 40,
    effective_from: form.effective_from,
    effective_to: form.effective_to || null,
    description: form.description,
    rules: mappedRules
  };

  if (isEditMode.value && editId.value) {
    updateLeavePolicy(editId.value, payload);
    isSaved.value = true;
    captureBaseline();
    toast.success(`Leave policy "${form.name}" updated.`);
    router.push('/hr/leave-policies');
    return;
  }

  const created = createLeavePolicy(payload);
  isSaved.value = true;
  toast.success(`Leave policy "${created.name}" saved.`);
  router.push('/hr/leave-policies');
};
</script>

<template>
  <div class="create-page">
    <!-- Transparent Canvas Header Bar (Figma 7009:113580) -->
    <div class="create-header-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <SaveStateBadge :isSaved="isSaved" :isDraft="false" />
        </template>
      </AppBreadcrumb>

      <div class="header-actions">
        <FormClearUndoButton
          :is-undo="canUndo"
          size="md"
          @clear="handleClearForm"
          @undo="undoChanges"
        />
        <AppButton variant="primary" size="md" @click="handleSavePolicy">
          Save
        </AppButton>
      </div>
    </div>

    <ProblemChecklist
      v-if="hasProblems"
      :items="problemItems"
      action-label="Save"
      @select="goToProblem"
      @action="handleSavePolicy"
      @close="clearProblems"
    />

    <!-- Primary Tabs (Figma 7009:113592) -->
    <div class="tabs-row">
      <BaseTabs v-model="activeTab" :tabs="policyTabs" type="rounded" />
    </div>

    <!-- TAB 1: POLICY DETAIL (Figma 7009:113578) -->
    <div v-if="activeTab === 'details'" class="tab-panel-stack">
      <section class="form-card">
        <div class="form-grid-3">
          <FormEntitySelect
            v-model="form.entity_id"
            label="Owning Entity"
            placeholder="Select Entity"
            :options="entityOptions"
            required
            :error="fieldErrors.entity_id"
            data-problem="entity_id"
            :teleport="true"
            @update:model-value="clearFieldError('entity_id')"
          />

          <FormInput
            v-model="form.name"
            label="Leave Policy Name"
            required
            :error="fieldErrors.name"
            data-problem="name"
            @blur="handleNameBlur"
            @update:model-value="clearFieldError('name')"
          />

          <FormInput
            v-model="form.code"
            label="Leave Policy Code"
            required
            :error="fieldErrors.code"
            data-problem="code"
            @update:model-value="clearFieldError('code')"
          />

          <FormSelect
            v-model="form.work_calendar_id"
            label="Work Calendar"
            placeholder="Select Calendar"
            :options="workCalendarOptions"
            required
            :error="fieldErrors.work_calendar_id"
            data-problem="work_calendar_id"
            :teleport="true"
            @update:model-value="clearFieldError('work_calendar_id')"
          />

          <FormInput
            v-model="form.effective_from"
            type="date"
            label="Effective From"
            required
            :error="fieldErrors.effective_from"
            data-problem="effective_from"
            @update:model-value="clearFieldError('effective_from')"
          />

          <FormInput
            v-model="form.effective_to"
            type="date"
            label="Effective To"
          />
        </div>
      </section>

      <!-- Card 2: Collapsible Leave Policy Description (Figma 7009:113612) -->
      <BaseCollapsible title="Leave Policy Description" :default-open="false" radius="lg">
        <FormRichText v-model="form.description" :max-length="5000" />
      </BaseCollapsible>
    </div>

    <!-- TAB 2: LEAVE POLICY RULES (Figma 7009:113778) -->
    <section v-else-if="activeTab === 'rules'" class="subtable-card" data-problem="rules">
      <div class="subtable-header-block">
        <h2 class="subtable-title">Leave Policy Rule</h2>
        <p class="subtable-subtitle">
          Statutory accrual formulas, carry-forward ceilings, and encashment rights per leave type.
        </p>
      </div>

      <DynamicSubTable
        v-model="rules"
        :columns="ruleColumns"
        entityName="Rule"
        entityNamePlural="Rules"
        :newRowFactory="createDefaultRule"
      >
        <template #expand-modal="{ row, getRowOptions }">
          <div class="modal-form-stack">
            <div class="modal-grid-2">
              <FormSelect
                v-model="row.leave_type_id"
                label="Leave Type"
                placeholder="Select Type"
                :options="getRowOptions('leave_type_id')"
                required
                :teleport="true"
              />

              <FormSelect
                v-model="row.accrual_method"
                label="Accrual Method"
                placeholder="Select Method"
                :options="accrualMethodOptions"
                required
                :teleport="true"
              />

              <FormInput
                v-model.number="row.days_per_year"
                type="number"
                label="Statutory Annual Days"
                hint="Baseline annual quota (e.g. 16.0d annual, 30.0d sick, 120.0d maternity)."
                :min="0"
                :step="0.5"
                required
              />

              <FormInput
                v-model.number="row.pay_percent"
                type="number"
                label="Pay Percent (%)"
                hint="100 for full pay, 50 for half pay, 0 for unpaid leave."
                :min="0"
                :max="100"
                required
              />

              <FormInput
                v-model.number="row.extra_days_per_service_year"
                type="number"
                label="Extra Days / Service Year"
                hint="+1.0 day for each additional completed service year."
                :min="0"
                :step="0.5"
              />

              <FormInput
                v-model.number="row.max_days"
                type="number"
                label="Entitlement Ceiling / Max Days"
                :min="0"
                :step="0.5"
              />

              <FormInput
                v-model.number="row.min_service_months"
                type="number"
                label="Min Service Required (Months)"
                hint="Tenure required before this leave can be requested."
                :min="0"
              />

              <FormInput
                v-model.number="row.max_carry_forward_days"
                type="number"
                label="Max Carry Forward Days"
                hint="Unused balance rollable into next fiscal year (0 = forfeiture)."
                :min="0"
                :step="0.5"
              />

              <FormInput
                v-model.number="row.carry_forward_expiry_months"
                type="number"
                label="Carry Forward Expiry (Months)"
                hint="Statutory limit: 24 months (2 fiscal cycles in Ethiopia)."
                :min="0"
              />

              <FormInput
                v-model.number="row.notice_days"
                type="number"
                label="Advance Notice Required (Days)"
                :min="0"
              />

              <FormSelect
                v-model="row.rounding"
                label="Fractional Day Rounding"
                placeholder="Select Rounding"
                :options="roundingOptions"
                :teleport="true"
              />

              <FormSelect
                v-model="row.gender"
                label="Gender Eligibility"
                placeholder="Select Gender"
                :options="genderEligibilityOptions"
                :clearable="true"
                :teleport="true"
              />

              <FormInput
                v-model.number="row.max_splits_per_year"
                type="number"
                label="Max Request Splits / Year"
                hint="Maximum separate leave applications permitted per fiscal cycle (blank = unlimited)."
                :min="1"
              />

              <FormInput
                v-model.number="row.min_days_between_requests"
                type="number"
                label="Min Days Between Requests"
                hint="Mandatory cool-off interval between two bookings of this leave type."
                :min="0"
              />
            </div>

            <div class="modal-checkbox-grid">
              <FormCheckbox
                v-model="row.allow_encashment"
                label="Allow Leave Encashment"
                description="Permit unused balance to be converted to monetary cash payout upon application or separation."
              />
              <FormCheckbox
                v-model="row.allow_half_day"
                label="Allow Half-Day Bookings"
                description="Permit employees to book 0.5 morning or afternoon units against this entitlement."
              />
              <FormCheckbox
                v-model="row.requires_attachment"
                label="Mandatory Supporting Evidence"
                description="Enforce submission of medical certificate, court summons, or official evidence."
              />
              <FormCheckbox
                v-model="row.allow_negative_balance"
                label="Allow Negative Balance"
                description="Permit employees to borrow against next fiscal year's allocation if current balance is depleted."
              />
            </div>
          </div>
        </template>
      </DynamicSubTable>
    </section>
  </div>
</template>

<style scoped>
.create-page {
  display: flex;
  flex-direction: column;
  gap: 24px;
  font-family: var(--qmt-font-family-sans);
}

.create-header-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  background: transparent;
  border: none;
  box-shadow: none;
  padding: 0;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.tabs-row {
  display: flex;
  align-items: center;
}

.tab-panel-stack {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.form-card {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 16px;
  padding: 24px;
}

.form-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20px 24px;
}

@media (max-width: 960px) {
  .form-grid-3 {
    grid-template-columns: 1fr;
  }
}

.subtable-card {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 16px;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.subtable-header-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.subtable-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 16px);
  font-weight: 600;
  line-height: 24px;
  color: var(--alias-color-text-secondary, #404040);
}

.subtable-subtitle {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 14px);
  line-height: 20px;
  color: var(--alias-color-text-tertiary, #737373);
}

.modal-form-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.modal-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.modal-checkbox-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px 20px;
  padding-top: 4px;
}

@media (max-width: 640px) {
  .modal-checkbox-grid {
    grid-template-columns: 1fr;
  }
}
</style>
