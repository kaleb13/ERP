<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { 
  MoreVertical, X, Calendar, CalendarDays, List, 
  ChevronDown, Check, Save,
  FileText, UploadCloud, Trash2, CheckCircle2
} from 'lucide-vue-next';
import AppBreadcrumb from '../../components/AppBreadcrumb.vue';
import AppButton from '../../components/AppButton.vue';
import SaveStateBadge from '../../components/SaveStateBadge.vue';
import BaseTabs, { type BaseTabItem } from '../../components/BaseTabs.vue';
import FormInput from '../../components/FormInput.vue';
import FormSelect, { type SelectOption } from '../../components/FormSelect.vue';
import FormCheckbox from '../../components/FormCheckbox.vue';
import FormRichText from '../../components/FormRichText.vue';
import DynamicSubTable, { type DynamicTableColumn } from '../../components/DynamicSubTable.vue';
import SubmitOnBehalfCard, { type BehalfEmployeePreview } from '../../components/hr/SubmitOnBehalfCard.vue';
import { useToast } from '../../composables/useToast';

const router = useRouter();
const route = useRoute();

// ─── Breadcrumb Navigation Standard (AGENTS.md Rule 3) ───
const breadcrumbItems = [
  { label: 'Leave Requests', to: '/hr/leave-requests' },
  { label: 'Create Leave Request' }
];

// ─── Top Tabs: <BaseTabs /> Capsule Standard (Rule 1) ───
type TabKey = 'details' | 'schedule';
const activeTab = ref<TabKey>('details');

const tabs = computed<BaseTabItem<TabKey>[]>(() => [
  { id: 'details', label: 'Leave Detail', icon: CalendarDays },
  { id: 'schedule', label: `Daily Breakdown Schedule (${form.value?.schedule?.length || 0})`, icon: List }
]);

const scheduleColumns: DynamicTableColumn[] = [
  { key: 'formatted_date', label: 'Date', width: '167px', type: 'readonly' },
  { key: 'day_of_week', label: 'Day of Week', type: 'readonly' },
  { key: 'portion', label: 'Shift Portion', type: 'custom' }
];

const portionSelectOptions: SelectOption[] = [
  { value: 'full', label: 'Full Day' },
  { value: 'first_half', label: 'First Half Day' },
  { value: 'second_half', label: 'Second Half Day' }
];

const handlePortionSelect = (row: ScheduleDayItem, val: 'full' | 'first_half' | 'second_half') => {
  row.portion = val;
  row.day_value = val === 'full' ? 1.0 : 0.5;
};

// ─── Entities (LeaveRequest.entity_id FK Entity) ───
const entityOptions: SelectOption[] = [
  { value: 3, label: 'Haleta Corporate Headquarters' },
  { value: 7, label: 'Bole Branch & Regional Office' },
  { value: 9, label: 'Bahir Dar Regional Hub' },
  { value: 12, label: 'Piazza Commercial Center' }
];

// ─── Employees Directory Dataset ───
export interface EmployeeInfo {
  id: number;
  code: string;
  name: string;
  position: string;
  entity_id: number;
  avatar: string;
}

const employeesList: EmployeeInfo[] = [
  { 
    id: 22, 
    code: 'EMP-00124', 
    name: 'Almaz Kebede', 
    position: 'Senior Accountant', 
    entity_id: 3, 
    avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=120&h=120&q=80' 
  },
  { 
    id: 14, 
    code: 'EMP-00014', 
    name: 'Abebe Kebede', 
    position: 'Senior Cashier', 
    entity_id: 7, 
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=120&h=120&q=80' 
  },
  { 
    id: 31, 
    code: 'EMP-00031', 
    name: 'Dawit Yohannes', 
    position: 'Logistics Officer', 
    entity_id: 9, 
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=120&h=120&q=80' 
  },
  { 
    id: 44, 
    code: 'EMP-00044', 
    name: 'Kassahun Belay', 
    position: 'Branch Head', 
    entity_id: 3, 
    avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=120&h=120&q=80' 
  },
  { 
    id: 7, 
    code: 'EMP-00007', 
    name: 'Marta Tadesse', 
    position: 'Branch Manager', 
    entity_id: 3, 
    avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=120&h=120&q=80' 
  }
];

const employeeOptions = computed<SelectOption[]>(() => {
  return employeesList.map(e => ({
    value: e.id,
    label: `${e.name} (${e.code})`
  }));
});

// ─── Covering Colleagues (LeaveRequest.handover_employee_id) ───
const colleagueOptions = computed<SelectOption[]>(() => {
  return employeesList
    .filter(e => e.id !== form.value.employee_id)
    .map(e => ({
      value: e.id,
      label: `${e.name} (${e.position})`
    }));
});

// ─── Leave Types (LeaveType [REF] Schema) ───
const leaveTypeOptions: SelectOption[] = [
  { value: 1, label: 'Annual Leave' },
  { value: 2, label: 'Sick Leave' },
  { value: 3, label: 'Maternity Leave' },
  { value: 4, label: 'Paternity Leave' },
  { value: 5, label: 'Bereavement Leave' },
  { value: 6, label: 'Unpaid Leave' }
];

// ─── Balances Dataset (LeaveBalance Schema lines 1662–1687) ───
export interface LeaveBalanceInfo {
  leave_type_id: number;
  leave_type_code: string;
  leave_type_name: string;
  entitled_days: number;
  taken_days: number;
  pending_days: number;
  available_days: number;
  color_theme: string;
}

const balancesByEmployee: Record<number, Record<number, LeaveBalanceInfo>> = {
  22: {
    1: { leave_type_id: 1, leave_type_code: 'ANNUAL', leave_type_name: 'Annual Leave', entitled_days: 18.0, taken_days: 2.5, pending_days: 0.0, available_days: 15.5, color_theme: '#0B529C' },
    2: { leave_type_id: 2, leave_type_code: 'SICK', leave_type_name: 'Sick Leave', entitled_days: 30.0, taken_days: 0.0, pending_days: 0.0, available_days: 30.0, color_theme: '#10B981' },
    3: { leave_type_id: 3, leave_type_code: 'MATERNITY', leave_type_name: 'Maternity Leave', entitled_days: 120.0, taken_days: 0.0, pending_days: 0.0, available_days: 120.0, color_theme: '#8B5CF6' },
    4: { leave_type_id: 4, leave_type_code: 'PATERNITY', leave_type_name: 'Paternity Leave', entitled_days: 5.0, taken_days: 0.0, pending_days: 0.0, available_days: 5.0, color_theme: '#0284C7' },
    5: { leave_type_id: 5, leave_type_code: 'BEREAVEMENT', leave_type_name: 'Bereavement Leave', entitled_days: 3.0, taken_days: 0.0, pending_days: 0.0, available_days: 3.0, color_theme: '#64748B' },
    6: { leave_type_id: 6, leave_type_code: 'UNPAID', leave_type_name: 'Unpaid Leave', entitled_days: 0.0, taken_days: 0.0, pending_days: 0.0, available_days: 0.0, color_theme: '#94A3B8' }
  },
  14: {
    1: { leave_type_id: 1, leave_type_code: 'ANNUAL', leave_type_name: 'Annual Leave', entitled_days: 18.0, taken_days: 0.0, pending_days: 2.0, available_days: 16.0, color_theme: '#0B529C' },
    2: { leave_type_id: 2, leave_type_code: 'SICK', leave_type_name: 'Sick Leave', entitled_days: 30.0, taken_days: 0.0, pending_days: 0.0, available_days: 30.0, color_theme: '#10B981' },
    3: { leave_type_id: 3, leave_type_code: 'MATERNITY', leave_type_name: 'Maternity Leave', entitled_days: 120.0, taken_days: 0.0, pending_days: 0.0, available_days: 120.0, color_theme: '#8B5CF6' },
    4: { leave_type_id: 4, leave_type_code: 'PATERNITY', leave_type_name: 'Paternity Leave', entitled_days: 5.0, taken_days: 0.0, pending_days: 0.0, available_days: 5.0, color_theme: '#0284C7' },
    5: { leave_type_id: 5, leave_type_code: 'BEREAVEMENT', leave_type_name: 'Bereavement Leave', entitled_days: 3.0, taken_days: 0.0, pending_days: 0.0, available_days: 3.0, color_theme: '#64748B' },
    6: { leave_type_id: 6, leave_type_code: 'UNPAID', leave_type_name: 'Unpaid Leave', entitled_days: 0.0, taken_days: 0.0, pending_days: 0.0, available_days: 0.0, color_theme: '#94A3B8' }
  }
};

// ─── LeaveRequestDay Sub-Schedule Item (HR_Schema lines 1742–1760) ───
export interface ScheduleDayItem {
  no: number;
  date: string;
  formatted_date: string;
  day_of_week: string;
  portion: 'full' | 'first_half' | 'second_half';
  day_value: number;
}

// ─── Master Form State ───
const form = ref({
  entity_id: 3,
  employee_id: 22,
  leave_type_id: 1,
  start_date: '2026-09-01',
  end_date: '2026-09-02',
  handover_employee_id: 14 as number | null,
  is_half_day: false,
  reason: '',
  attachments: [] as { name: string; size: string }[],
  schedule: [] as ScheduleDayItem[]
});

// Accordion toggle for Reason & Attachments
const isReasonOpen = ref(true);

// Submit on Behalf toggle (Figma 8949:92097)
const CURRENT_USER_EMPLOYEE_ID = 22;
const submitOnBehalf = ref(false);

watch(submitOnBehalf, (enabled) => {
  if (!enabled) {
    form.value.employee_id = CURRENT_USER_EMPLOYEE_ID;
  }
});

// Popover state for Tab 2 Shift Portion dropdown
const activePortionRowIdx = ref<number | null>(null);

// Selected employee profile
const selectedEmployee = computed<EmployeeInfo>(() => {
  return employeesList.find(e => e.id === form.value.employee_id) || employeesList[0];
});

const behalfEmployeePreview = computed<BehalfEmployeePreview>(() => ({
  id: selectedEmployee.value.id,
  name: selectedEmployee.value.name,
  code: selectedEmployee.value.code,
  role: selectedEmployee.value.position,
  avatar: selectedEmployee.value.avatar
}));

// Selected employee active leave balance
const activeLeaveBalance = computed<LeaveBalanceInfo>(() => {
  const empBalances = balancesByEmployee[form.value.employee_id] || balancesByEmployee[22];
  return empBalances[form.value.leave_type_id] || empBalances[1];
});

// Sync from route query params when arriving from QuickCreateModal Expand
onMounted(() => {
  if (route.query.entity_id) form.value.entity_id = Number(route.query.entity_id);
  if (route.query.employee_id) form.value.employee_id = Number(route.query.employee_id);
  if (route.query.leave_type_id) form.value.leave_type_id = Number(route.query.leave_type_id);
  if (route.query.start_date) form.value.start_date = String(route.query.start_date);
  if (route.query.end_date) form.value.end_date = String(route.query.end_date);
  if (route.query.handover_employee_id) form.value.handover_employee_id = Number(route.query.handover_employee_id);
  if (route.query.is_half_day) form.value.is_half_day = route.query.is_half_day === '1';
  if (route.query.reason) form.value.reason = String(route.query.reason);
  rebuildSchedule();
});

// Rebuild day-by-day schedule when dates or half-day flag change
const rebuildSchedule = () => {
  if (!form.value.start_date || !form.value.end_date) {
    form.value.schedule = [];
    return;
  }
  const start = new Date(form.value.start_date);
  const end = new Date(form.value.end_date);
  if (isNaN(start.getTime()) || isNaN(end.getTime()) || end < start) {
    form.value.schedule = [];
    return;
  }

  const list: ScheduleDayItem[] = [];
  const curr = new Date(start);
  let count = 0;
  while (curr <= end && count < 60) {
    const dayStr = curr.toISOString().slice(0, 10);
    const formatted = curr.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    const dayName = curr.toLocaleDateString('en-US', { weekday: 'long' });
    const defaultPortion: 'full' | 'first_half' | 'second_half' = form.value.is_half_day ? 'first_half' : 'full';
    
    list.push({
      no: count + 1,
      date: dayStr,
      formatted_date: formatted,
      day_of_week: dayName,
      portion: defaultPortion,
      day_value: defaultPortion === 'full' ? 1.0 : 0.5
    });
    curr.setDate(curr.getDate() + 1);
    count++;
    if (form.value.is_half_day) break;
  }
  form.value.schedule = list;
};

watch(() => [form.value.start_date, form.value.end_date, form.value.is_half_day], () => {
  rebuildSchedule();
});

// Shift Portion Popover Actions
const togglePortionPopover = (idx: number) => {
  if (activePortionRowIdx.value === idx) {
    activePortionRowIdx.value = null;
  } else {
    activePortionRowIdx.value = idx;
  }
};

const selectPortion = (item: ScheduleDayItem, portion: 'full' | 'first_half' | 'second_half') => {
  item.portion = portion;
  item.day_value = portion === 'full' ? 1.0 : 0.5;
  activePortionRowIdx.value = null;
};

const getPortionLabel = (portion: 'full' | 'first_half' | 'second_half') => {
  switch (portion) {
    case 'full': return 'Full Day';
    case 'first_half': return 'First Half Day';
    case 'second_half': return 'Second Half Day';
  }
};

// Total requested days dynamically computed
const computedRequestedDays = computed(() => {
  if (form.value.schedule.length === 0) return 0;
  return form.value.schedule.reduce((sum, d) => sum + d.day_value, 0);
});

// Top bar state
const { toast } = useToast();
const isSaved = ref(false);
const showMoreDropdown = ref(false);

const showToast = (msg: string) => {
  toast.success(msg);
};

const handleClearForm = () => {
  form.value = {
    entity_id: 3,
    employee_id: 22,
    leave_type_id: 1,
    start_date: new Date().toISOString().slice(0, 10),
    end_date: new Date().toISOString().slice(0, 10),
    handover_employee_id: 14,
    is_half_day: false,
    reason: '',
    attachments: [],
    schedule: []
  };
  rebuildSchedule();
  showToast('Form cleared.');
};

const handleSaveDraft = () => {
  showMoreDropdown.value = false;
  showToast('Leave request saved as Draft.');
  isSaved.value = true;
};

const handleSubmit = () => {
  if (!form.value.start_date || !form.value.end_date) {
    showToast('Please select valid start and end dates.');
    return;
  }
  if (computedRequestedDays.value <= 0) {
    showToast('At least one day must be included in the request.');
    return;
  }
  isSaved.value = true;
  showToast('Leave request submitted successfully.');
  setTimeout(() => {
    router.push('/hr/leave-requests');
  }, 1000);
};

const handleFileUpload = (e: Event) => {
  const target = e.target as HTMLInputElement;
  if (target.files && target.files.length > 0) {
    const file = target.files[0];
    form.value.attachments.push({
      name: file.name,
      size: `${(file.size / 1024).toFixed(0)} KB`
    });
    showToast(`Attached ${file.name}`);
  }
};

const removeAttachment = (idx: number) => {
  form.value.attachments.splice(idx, 1);
};
</script>

<template>
  <div class="leave-create-page" @click="showMoreDropdown = false; activePortionRowIdx = null">
    <!-- ─── TOP BAR: Breadcrumb + Not Saved Badge + Action Buttons ─── -->
    <div class="top-nav-bar">
      <div class="breadcrumb-group">
        <AppBreadcrumb :items="breadcrumbItems">
          <template #badge>
            <SaveStateBadge :isSaved="isSaved" />
          </template>
        </AppBreadcrumb>
      </div>

      <div class="actions-group">
        <!-- Dynamic 3-Dots More Menu [ ⋮ ] (Draft Support per Rule 4) -->
        <div class="more-menu-wrapper" @click.stop>
          <AppButton 
            variant="outline" 
            size="sm" 
            iconOnly
            title="More actions"
            @click="showMoreDropdown = !showMoreDropdown"
          >
            <MoreVertical :size="16" />
          </AppButton>

          <Transition name="dropdown-fade">
            <div v-if="showMoreDropdown" class="more-dropdown-menu">
              <button type="button" class="more-menu-item" @click="handleSaveDraft">
                <FileText :size="14" />
                <span>Save as Draft</span>
              </button>
            </div>
          </Transition>
        </div>

        <!-- Clear Form Secondary Button -->
        <AppButton 
          variant="outline" 
          size="sm" 
          @click="handleClearForm"
        >
          <template #icon-left><X :size="14" /></template>
          Clear Form
        </AppButton>

        <!-- Save Primary Button -->
        <AppButton 
          variant="primary" 
          size="sm" 
          @click="handleSubmit"
        >
          Save
        </AppButton>
      </div>
    </div>

    <!-- ─── TOP TABS: <BaseTabs /> Capsule Standard (Rule 1) ─── -->
    <div class="tabs-container">
      <BaseTabs 
        v-model="activeTab" 
        :tabs="tabs" 
      />
    </div>

    <!-- ─── TAB 1: LEAVE DETAIL ─── -->
    <div v-show="activeTab === 'details'" class="tab-content-stack">
      <!-- ════ SUBMIT ON BEHALF CARD (Figma 8949:92097) ════ -->
      <SubmitOnBehalfCard
        v-model:enabled="submitOnBehalf"
        :employee-id="form.employee_id"
        :options="employeeOptions"
        :employee="behalfEmployeePreview"
        @update:employee-id="form.employee_id = Number($event)"
      >
        <template #metrics>
          <div class="elc-metrics-col">
            <div class="elc-stat-box highlight-box">
              <span class="elc-stat-label">Available Balance</span>
              <span class="elc-stat-val text-brand-blue">{{ activeLeaveBalance.available_days.toFixed(1) }} Days</span>
            </div>

            <div class="elc-stat-divider"></div>

            <div class="elc-stat-box">
              <span class="elc-stat-label">Entitled</span>
              <span class="elc-stat-val">{{ activeLeaveBalance.entitled_days.toFixed(1) }} d</span>
            </div>

            <div class="elc-stat-box">
              <span class="elc-stat-label">Taken</span>
              <span class="elc-stat-val">{{ activeLeaveBalance.taken_days.toFixed(1) }} d</span>
            </div>

            <div class="elc-stat-box">
              <span class="elc-stat-label">In Review</span>
              <span class="elc-stat-val">{{ activeLeaveBalance.pending_days.toFixed(1) }} d</span>
            </div>
          </div>
        </template>
      </SubmitOnBehalfCard>

      <!-- ════ MASTER FORM CARD (Card 1) ════ -->
      <div class="clean-card">
        <!-- Row 1: Select Entity * | Hand Over Employee * (2-Column Grid) -->
        <div class="form-grid-2col">
          <FormSelect
            v-model="form.entity_id"
            label="Select Entity"
            :options="entityOptions"
            placeholder="Select Entity"
            :required="true"
          />

          <FormSelect
            v-model="form.handover_employee_id"
            label="Hand Over Employee"
            :options="colleagueOptions"
            placeholder="Select Employee"
            :required="true"
          />
        </div>

        <!-- Row 2: Leave Type * | Start Date * | End Date * (3-Column Grid) -->
        <div class="form-grid-3col">
          <FormSelect
            v-model="form.leave_type_id"
            label="Leave Type"
            :options="leaveTypeOptions"
            placeholder="Select Type"
            :required="true"
          />

          <FormInput
            v-model="form.start_date"
            type="date"
            label="Start Date"
            :required="true"
            :icon="Calendar"
          >
            <template #suffix>
              <span class="gc-badge">GC</span>
            </template>
          </FormInput>

          <FormInput
            v-model="form.end_date"
            type="date"
            label="End Date"
            :required="true"
            :icon="Calendar"
          >
            <template #suffix>
              <span class="gc-badge">GC</span>
            </template>
          </FormInput>
        </div>

        <!-- Half Day Checkbox Strip -->
        <div class="checkbox-row-wrapper">
          <FormCheckbox
            v-model="form.is_half_day"
            label="Half day Leave"
            description="Indicate whether this request applies only to morning or afternoon operational shift portion."
          />
        </div>
      </div>

      <!-- ════ CARD 2: ACCORDION - LEAVE DESCRIPTION / REASON ════ -->
      <div class="clean-card accordion-card">
        <!-- Accordion Header -->
        <div class="accordion-header" @click="isReasonOpen = !isReasonOpen">
          <div class="accordion-title-wrap">
            <span class="accordion-title-text">Leave Description / Reason</span>
            <ChevronDown :size="16" class="accordion-arrow" :class="{ 'rotate-180': isReasonOpen }" />
          </div>
        </div>

        <!-- Accordion Body -->
        <div v-show="isReasonOpen" class="accordion-body-content">
          <!-- Section 1: Supporting Document Required * -->
          <div class="evidence-block">
            <label class="field-title-label">
              Supporting Document Required <span class="required-asterisk">*</span>
            </label>

            <!-- File Upload Dropzone -->
            <div class="file-upload-dropzone" @click="$refs.fileInput.click()">
              <input 
                ref="fileInput" 
                type="file" 
                class="hidden-file-input" 
                @change="handleFileUpload" 
              />
              <UploadCloud :size="24" class="upload-icon-sky" />
              <div class="upload-prompt-text">
                <span class="text-blue-link">Click to upload</span> or drag and drop
              </div>
              <span class="upload-subtext">Picture files up to 10MB</span>
            </div>

            <!-- Uploaded Files Stack -->
            <div v-if="form.attachments.length > 0" class="attachments-list-stack">
              <div v-for="(att, idx) in form.attachments" :key="idx" class="attachment-item-row">
                <div class="att-meta">
                  <FileText :size="15" class="text-blue-600" />
                  <span class="att-name">{{ att.name }}</span>
                  <span class="att-size">({{ att.size }})</span>
                </div>
                <button type="button" class="btn-remove-att" @click="removeAttachment(idx)">
                  <Trash2 :size="14" />
                </button>
              </div>
            </div>
          </div>

          <!-- Section 2: Standard Rich Text Component -->
          <FormRichText 
            v-model="form.reason" 
            label="Reason & Additional Justification"
            placeholder="Explain the detailed justification, medical notes, or travel remarks..."
            :max-length="5000"
          />
        </div>
      </div>
    </div>

    <!-- ─── TAB 2: DAILY BREAKDOWN SCHEDULE (Figma Node 7009:114091) ─── -->
    <div v-show="activeTab === 'schedule'" class="tab-content-stack">
      <div class="clean-card">
        <div class="schedule-header-box">
          <h4 class="schedule-title">Daily Breakdown Schedule</h4>
          <p class="schedule-subtitle">Configure day-by-day portions and attendance debit values for each requested day.</p>
        </div>

        <DynamicSubTable
          v-model="form.schedule"
          :columns="scheduleColumns"
          entity-name="Schedule Day"
          entity-name-plural="Schedule Days"
          empty-text="Select valid start and end dates to generate attendance schedule days."
          :can-add-row="true"
          :can-delete="true"
        >
          <!-- Custom Cell: Shift Portion FormSelect -->
          <template #portion="{ row }">
            <div class="table-cell-select-wrap">
              <FormSelect
                v-model="row.portion"
                :options="portionSelectOptions"
                placeholder="Select Portion"
                variant="cell"
                :teleport="true"
                @update:modelValue="(val: any) => handlePortionSelect(row, val)"
              />
            </div>
          </template>

          <!-- Custom Expand Row Detail Modal (Authoritative Figma Spec) -->
          <template #expand-modal="{ row }">
            <div class="schedule-expand-modal-body">
              <div class="modal-grid-2col">
                <div class="modal-field-block">
                  <label class="modal-field-label">Scheduled Date</label>
                  <div class="modal-readonly-block">
                    <Calendar :size="15" class="text-tertiary" />
                    <span>{{ row.formatted_date || row.date || '—' }}</span>
                  </div>
                </div>

                <div class="modal-field-block">
                  <label class="modal-field-label">Day of Week</label>
                  <div class="modal-readonly-block">
                    <span>{{ row.day_of_week || '—' }}</span>
                  </div>
                </div>
              </div>

              <div class="modal-field-block mt-3">
                <FormSelect
                  v-model="row.portion"
                  label="Shift Portion"
                  :options="portionSelectOptions"
                  :teleport="true"
                  placeholder="Select Shift Portion"
                  @update:modelValue="(val: any) => handlePortionSelect(row, val)"
                />
              </div>

              <div class="modal-field-block mt-3">
                <label class="modal-field-label">Attendance Debit Impact</label>
                <div class="modal-debit-banner">
                  <span class="debit-pill">{{ (row.day_value || 1.0).toFixed(1) }} Days</span>
                  <span class="debit-note">Debited from employee's {{ activeLeaveBalance.leave_type_name }} balance.</span>
                </div>
              </div>
            </div>
          </template>
        </DynamicSubTable>
      </div>
    </div>
  </div>
</template>

<style scoped>
.leave-create-page {
  display: flex;
  flex-direction: column;
  gap: var(--alias-spacing-3xl, 24px);
  padding: 0;
  background-color: var(--alias-color-bg-canvas, #f8fafc);
  min-height: 100vh;
}

/* Top Nav Bar */
.top-nav-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 2px;
}

.breadcrumb-group {
  display: flex;
  align-items: center;
  gap: 12px;
}

.badge-not-saved {
  background-color: var(--alias-color-background-warning-subtle, #fef3c6);
  color: var(--alias-color-text-warning, #bb4d00);
  font-size: 11px;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 4px;
}

.badge-saved {
  background-color: var(--alias-color-background-success-surface, #ecfdf5);
  color: var(--alias-color-text-success, #007a55);
  font-size: 11px;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 4px;
}

.actions-group {
  display: flex;
  align-items: center;
  gap: 10px;
}

.more-menu-wrapper {
  position: relative;
}

.btn-more-options {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 8px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  color: var(--alias-color-text-secondary, #404040);
  cursor: pointer;
  transition: all 0.15s;
}

.btn-more-options:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.more-dropdown-menu {
  position: absolute;
  top: 40px;
  right: 0;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1);
  padding: 4px;
  min-width: 150px;
  z-index: 50;
}

.more-menu-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 8px 12px;
  border: none;
  background: transparent;
  font-size: 12.5px;
  color: var(--alias-color-text-secondary, #404040);
  cursor: pointer;
  border-radius: 6px;
  text-align: left;
}

.more-menu-item:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
}

.btn-clear-form {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 34px;
  padding: 0 14px;
  border-radius: 8px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  color: var(--alias-color-text-secondary, #404040);
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s;
}

.btn-clear-form:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.btn-save-primary {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 34px;
  padding: 0 18px;
  border-radius: 8px;
  border: none;
  background-color: var(--alias-color-background-brand-blue, #0b529c);
  color: #ffffff;
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s;
}

.btn-save-primary:hover {
  background-color: #094380;
}

/* Tabs */
.tabs-container {
  display: flex;
}

/* Content Stack */
.tab-content-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

/* Clean Master Card */
.clean-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 10px;
  padding: 22px 24px;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

/* Form Grids */
.form-grid-2col {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: var(--alias-spacing-2xl, 20px) var(--alias-spacing-xl, 16px);
}

.form-grid-3col {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: var(--alias-spacing-2xl, 20px) var(--alias-spacing-xl, 16px);
}

@media (max-width: 900px) {
  .form-grid-3col, .form-grid-2col {
    grid-template-columns: 1fr;
  }
}

/* GC Badge inside Date inputs */
.gc-badge {
  font-size: 11px;
  font-weight: 600;
  color: var(--alias-color-text-tertiary, #737373);
  background-color: var(--alias-color-background-hover, #f5f5f5);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  padding: 2px 6px;
  border-radius: 4px;
}

.checkbox-row-wrapper {
  padding-top: 2px;
}

/* ─── EMPLOYEE LEAVE CARD (Image 1 Bottom) ─── */
.employee-leave-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  padding: 12px 18px;
  margin-top: 4px;
}

.elc-identity-col {
  display: flex;
  align-items: center;
  gap: 12px;
}

.elc-avatar-img {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  object-fit: cover;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.elc-text-block {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.elc-name {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.elc-meta-line {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--alias-color-text-tertiary, #737373);
}

.elc-sep {
  color: #cbd5e1;
}

.elc-role-pill {
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  padding: 1px 8px;
  border-radius: 4px;
  font-size: 11.5px;
}

.elc-metrics-col {
  display: flex;
  align-items: center;
  gap: 16px;
}

.elc-stat-box {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
}

.elc-stat-label {
  font-size: 11px;
  color: var(--alias-color-text-tertiary, #737373);
}

.elc-stat-val {
  font-size: 13px;
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.highlight-box {
  align-items: flex-end;
}

.text-brand-blue {
  color: var(--alias-color-text-brand-primary, #0b529c) !important;
  font-size: 13.5px;
}

.elc-stat-divider {
  width: 1px;
  height: 24px;
  background-color: var(--alias-color-background-tertiary, #e5e5e5);
}

/* ─── CARD 2: ACCORDION SECTION ─── */
.accordion-card {
  padding: 0;
  overflow: hidden;
}

.accordion-header {
  padding: 16px 20px;
  cursor: pointer;
  user-select: none;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  transition: background-color 0.15s;
}

.accordion-header:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.accordion-title-wrap {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.accordion-title-text {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.accordion-arrow {
  color: var(--alias-color-text-tertiary, #737373);
  transition: transform 0.2s;
}

.rotate-180 {
  transform: rotate(180deg);
}

.accordion-body-content {
  padding: 0 20px 20px 20px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

/* Evidence Dropzone */
.evidence-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field-title-label {
  font-size: 12.5px;
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.required-asterisk {
  color: var(--alias-color-icon-error, #e7000b);
}

.file-upload-dropzone {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 24px 16px;
  border: 1px dashed var(--alias-color-border-primary, #d4d4d4);
  border-radius: 8px;
  background-color: var(--alias-color-background-primary, #fafafa);
  cursor: pointer;
  transition: all 0.15s;
}

.file-upload-dropzone:hover {
  background-color: var(--alias-color-background-brand-blue-surface, #f1f7fe);
  border-color: var(--alias-color-background-brand-blue, #0b529c);
}

.hidden-file-input {
  display: none;
}

.upload-icon-sky {
  color: var(--alias-color-text-tertiary, #737373);
}

.upload-prompt-text {
  font-size: 12.5px;
  color: var(--alias-color-text-secondary, #404040);
}

.text-blue-link {
  color: var(--alias-color-text-brand-primary, #0b529c);
  font-weight: 500;
}

.upload-subtext {
  font-size: 11px;
  color: var(--alias-color-text-tertiary, #737373);
}

.attachments-list-stack {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 4px;
}

.attachment-item-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 12px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 6px;
}

.att-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}

.att-name {
  font-weight: 500;
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.att-size {
  color: var(--alias-color-text-tertiary, #a1a1a1);
  font-size: 11px;
}

.btn-remove-att {
  background: transparent;
  border: none;
  color: var(--alias-color-text-tertiary, #a1a1a1);
  cursor: pointer;
  padding: 2px;
}

.btn-remove-att:hover {
  color: var(--alias-color-icon-error, #e7000b);
}

/* WYSIWYG Editor */
.wysiwyg-editor-box {
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  overflow: hidden;
}

.wysiwyg-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.toolbar-left-group {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.toolbar-right-group {
  display: flex;
  align-items: center;
  gap: 4px;
}

.tb-select-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 28px;
  padding: 0 8px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border-radius: 4px;
  font-size: 12px;
  color: var(--alias-color-text-secondary, #404040);
  cursor: pointer;
}

.tb-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  background: transparent;
  border: none;
  border-radius: 4px;
  color: var(--alias-color-text-tertiary, #737373);
  cursor: pointer;
  font-size: 12px;
}

.tb-btn:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
}

.tb-divider {
  width: 1px;
  height: 16px;
  background-color: var(--alias-color-background-tertiary, #e5e5e5);
  margin: 0 2px;
}

.wysiwyg-textarea {
  width: 100%;
  border: none;
  outline: none;
  padding: 12px 14px;
  font-size: 13px;
  color: var(--alias-color-text-secondary, #404040);
  font-family: inherit;
  resize: vertical;
  min-height: 120px;
}

.wysiwyg-footer {
  display: flex;
  justify-content: flex-start;
  padding: 6px 14px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
}

.char-counter-text {
  font-size: 11.5px;
  color: var(--alias-color-text-tertiary, #737373);
}

/* ─── TAB 2: DAILY BREAKDOWN SCHEDULE (Image 2) ─── */
.schedule-header-box {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.schedule-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.schedule-subtitle {
  margin: 0;
  font-size: 12px;
  color: var(--alias-color-text-tertiary, #737373);
}

.table-cell-select-wrap {
  width: 100%;
  min-width: 180px;
}

.debit-pill {
  font-size: 13px;
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.table-responsive-wrapper {
  overflow-x: auto;
}

.schedule-table {
  width: 100%;
  border-collapse: collapse;
}

.schedule-table th {
  background-color: var(--alias-color-background-primary, #fafafa);
  color: var(--alias-color-text-tertiary, #737373);
  font-size: 12px;
  font-weight: 500;
  padding: 10px 14px;
  text-align: left;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.schedule-table td {
  padding: 10px 14px;
  font-size: 13px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  vertical-align: middle;
}

.td-date-bold {
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.td-tertiary {
  color: var(--alias-color-text-tertiary, #737373);
}

.td-portion-cell {
  position: relative;
}

.portion-trigger-wrapper {
  position: relative;
  display: inline-block;
  min-width: 140px;
}

.btn-portion-trigger {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  height: 32px;
  padding: 0 10px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border-radius: 6px;
  font-size: 12.5px;
  color: var(--alias-color-text-secondary, #404040);
  cursor: pointer;
  text-align: left;
}

.btn-portion-trigger:hover {
  border-color: var(--alias-color-border-primary, #d4d4d4);
}

/* Popover Menu matching Image 2 */
.portion-popover-menu {
  position: absolute;
  top: 36px;
  left: 0;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1);
  padding: 4px;
  min-width: 160px;
  z-index: 50;
}

.portion-menu-option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 8px 12px;
  border: none;
  background: transparent;
  font-size: 12.5px;
  color: var(--alias-color-text-secondary, #404040);
  cursor: pointer;
  border-radius: 6px;
  text-align: left;
}

.portion-menu-option:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
}

.portion-menu-option.is-selected {
  font-weight: 500;
}

.portion-check-icon {
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.empty-state-row {
  text-align: center;
  padding: 24px;
  color: var(--alias-color-text-tertiary, #737373);
  font-size: 12.5px;
}

/* Schedule Expand Modal Layout */
.schedule-expand-modal-body {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.modal-grid-2col {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
}

.modal-field-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.modal-field-label {
  font-size: 13px;
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.modal-readonly-block {
  min-height: 40px;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 12px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-md, 8px);
  font-size: 13.5px;
  color: var(--alias-color-text-secondary, #404040);
  font-weight: 450;
}

.modal-debit-banner {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  background-color: var(--alias-color-background-brand-blue-surface, #f1f7fe);
  border: 1px solid var(--alias-color-border-brand-subtle, #e1eefd);
  border-radius: 8px;
}

.debit-note {
  font-size: 12.5px;
  color: var(--alias-color-text-secondary, #404040);
}
</style>
