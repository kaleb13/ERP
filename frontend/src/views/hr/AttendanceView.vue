<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  Clock, AlertTriangle, CheckCircle2, Plus,
  Search, Filter, MoreVertical, Calendar,
  X, ChevronLeft, ChevronRight, RotateCcw,
  Fingerprint, ArrowDownLeft, ArrowUpRight, Lock,
  Unlock, XCircle, Play, Eye
} from 'lucide-vue-next';
import AppBreadcrumb from '../../components/AppBreadcrumb.vue';
import AppButton from '../../components/AppButton.vue';
import BaseButton from '../../components/BaseButton.vue';
import BaseBadge from '../../components/BaseBadge.vue';
import BadgeGroup from '../../components/BadgeGroup.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/BaseDropdownMenu.vue';
import MetricCard from '../../components/MetricCard.vue';
import BaseTabs, { type BaseTabItem } from '../../components/BaseTabs.vue';
import AppDataTable from '../../components/AppDataTable.vue';
import QuickCreateModal from '../../components/QuickCreateModal.vue';
import FormSelect from '../../components/FormSelect.vue';
import FormInput from '../../components/FormInput.vue';
import FormTextarea from '../../components/FormTextarea.vue';
import FormCheckbox from '../../components/FormCheckbox.vue';
import TableFloatingBar from '../../components/TableFloatingBar.vue';
import { type ColumnDef } from '../../components/BaseTable.vue';
import { useToast } from '../../composables/useToast';
import { useStatusTransitionModal } from '../../composables/useStatusTransitionModal';
import {
  attendanceDaysStore,
  rawPunchesStore,
  exceptionsStore,
  resolveAttendanceException,
  formatStatusLabel,
  getDayStatusBadgeColor,
  getExceptionTypeColor,
  formatExceptionType,
  formatExceptionState,
  getExceptionStateColor,
  type AttendanceDayStatus,
  type AttendanceDayRecord,
  type AttendanceLogRecord,
  type AttendanceExceptionRecord
} from './attendanceData';

const router = useRouter();
const { toast } = useToast();
const { openStatusModal } = useStatusTransitionModal();

const attendanceStatusOptions = (['present', 'late', 'early_leave', 'half_day', 'absent', 'on_leave', 'on_duty', 'scheduled'] as AttendanceDayStatus[]).map((st) => ({
  value: st,
  label: formatStatusLabel(st),
  color: getDayStatusBadgeColor(st),
  requiresReason: st === 'absent' || st === 'early_leave' || st === 'half_day',
  reasonLabel: `${formatStatusLabel(st)} Reason`,
  reasonPlaceholder: `Enter note for marking employee as ${formatStatusLabel(st)}...`
}));

const handleOpenDayStatusTransition = (item: AttendanceDayRecord) => {
  openStatusModal({
    entityType: 'Daily Attendance',
    entityName: `${item.employee_name} (${item.date})`,
    current: item.day_status,
    currentLabel: formatStatusLabel(item.day_status),
    currentColor: getDayStatusBadgeColor(item.day_status),
    options: attendanceStatusOptions,
    onApply: (nextStatus, reason) => {
      item.day_status = nextStatus as AttendanceDayStatus;
      toast.success(
        `${item.employee_name} attendance updated to ${formatStatusLabel(item.day_status)}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const exceptionStatusOptions = (['open', 'justified', 'regularized', 'rejected'] as const).map((st) => ({
  value: st,
  label: formatExceptionState(st),
  color: getExceptionStateColor(st),
  requiresReason: st === 'rejected' || st === 'justified',
  reasonLabel: st === 'rejected' ? 'Rejection Reason' : 'Justification Note',
  reasonPlaceholder: `Enter reason for marking exception ${formatExceptionState(st)}...`
}));

const handleOpenExceptionStatusTransition = (ex: AttendanceExceptionRecord) => {
  openStatusModal({
    entityType: 'Attendance Exception',
    entityName: `${ex.employee_name} (${formatExceptionType(ex.exception_type)})`,
    current: ex.exception_state,
    currentLabel: formatExceptionState(ex.exception_state),
    currentColor: getExceptionStateColor(ex.exception_state),
    options: exceptionStatusOptions,
    onApply: (nextStatus, reason) => {
      if (nextStatus === 'open') {
        ex.exception_state = 'open';
      } else {
        resolveAttendanceException(ex.id, nextStatus as 'justified' | 'regularized' | 'rejected', {
          reviewer_note: reason || `Updated inline to ${formatExceptionState(nextStatus as 'justified' | 'regularized' | 'rejected')}.`
        });
      }
      toast.success(
        `${ex.employee_name} exception updated to ${formatExceptionState(nextStatus as AttendanceExceptionRecord['exception_state'])}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

// ─── Breadcrumb ───
const breadcrumbItems = [
  { label: 'Daily Attendance' }
];

// ─── Active Tab State (Figma Node 7221:140238) ───
type TabKey = 'reconciliation' | 'punches' | 'exceptions';
const activeTab = ref<TabKey>('reconciliation');

// ─── Filter & Scope State ───
const selectedEntityFilter = ref('all');
const selectedShiftFilter = ref('all');
const selectedStatusFilter = ref('all');
const searchQuery = ref('');
const currentDateIso = ref('2026-07-27'); // Mon, Jul 27, 2026 (Matches Figma Node 7221:140229)
const showFiltersDropdown = ref(false);
const showColumnsModal = ref(false);
const isFullscreen = ref(false);
const sortAscending = ref(true);

// ─── Pagination State ───
const currentPage = ref(1);
const pageSize = ref(10);

// ─── Toast (Strict useToast Standard) ───
const showToast = (msg: string) => {
  toast.success('Attendance', msg);
};

// ─── Date Navigation ───
const formattedCurrentDate = computed(() => {
  const d = new Date(currentDateIso.value + 'T00:00:00');
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
});

const handlePrevDay = () => {
  const d = new Date(currentDateIso.value + 'T00:00:00');
  d.setDate(d.getDate() - 1);
  currentDateIso.value = d.toISOString().slice(0, 10);
};

const handleNextDay = () => {
  const d = new Date(currentDateIso.value + 'T00:00:00');
  d.setDate(d.getDate() + 1);
  currentDateIso.value = d.toISOString().slice(0, 10);
};

const handleToday = () => {
  currentDateIso.value = '2026-07-27';
};

const handleFilterByStatus = (status: AttendanceDayStatus) => {
  activeTab.value = 'reconciliation';
  currentPage.value = 1;
  if (selectedStatusFilter.value === status) {
    selectedStatusFilter.value = 'all';
  } else {
    selectedStatusFilter.value = status;
  }
};

const handleSelectExceptionsTab = () => {
  activeTab.value = 'exceptions';
  selectedStatusFilter.value = 'all';
  currentPage.value = 1;
};

// ─── Catalogues ───
const entityOptions = [
  { value: 'all', label: 'All Facilities & Branches' },
  { value: '7', label: 'Bole Commercial Branch' },
  { value: '9', label: 'Hawassa Industrial Plant' },
  { value: '3', label: 'Haleta Addis Ababa HQ' }
];

const shiftFilterOptions = [
  { value: 'all', label: 'All Shifts' },
  { value: '1', label: 'Office Day (08:30–17:30)' },
  { value: '2', label: 'Retail Morning (07:00–15:00)' },
  { value: '3', label: 'Retail Evening (14:30–22:30)' },
  { value: '4', label: 'Night Guard (22:00–06:00)' },
  { value: '5', label: 'Shop Split (09:00–20:00)' }
];

const statusFilterOptions = [
  { value: 'all', label: 'All Statuses' },
  { value: 'on_duty', label: 'On Duty' },
  { value: 'present', label: 'Present' },
  { value: 'late', label: 'Late Arrival' },
  { value: 'absent', label: 'Absent' },
  { value: 'on_leave', label: 'On Leave' },
  { value: 'scheduled', label: 'Scheduled' }
];

// ─── Shared Attendance Stores (Conforming to HR_Schema_final-v4.sql Section 7) ───
const attendanceDays = attendanceDaysStore;
const rawPunches = rawPunchesStore;
const exceptions = exceptionsStore;

// ─── Metric Cards Computed (Matches Figma Frame 7221:140238) ───
const metrics = computed(() => {
  const onDutyCount = attendanceDays.value.filter(d => d.day_status === 'on_duty').length;
  const presentCount = attendanceDays.value.filter(d => d.day_status === 'present').length;
  const lateCount = attendanceDays.value.filter(d => d.day_status === 'late').length;
  const openExceptions = exceptions.value.filter(e => e.exception_state === 'open').length;

  return {
    onDutyCount,
    presentCount,
    lateCount,
    openExceptions
  };
});

// ─── Dynamic Tab KPI Metrics (Matches Figma Nodes 7221:140229, 7221:140393, 7221:140547) ───
const tabMetrics = computed(() => {
  if (activeTab.value === 'exceptions') {
    return [
      {
        id: 'on_duty',
        label: 'ON DUTY RIGHT NOW',
        value: `${metrics.value.onDutyCount} Staff`,
        subtext: 'Live on working shifts',
        active: false,
        onClick: () => { activeTab.value = 'reconciliation'; handleFilterByStatus('on_duty'); }
      },
      {
        id: 'present',
        label: 'PRESENT & COMPLETED',
        value: `${metrics.value.presentCount}`,
        subtext: 'Successfully finished scheduled hours',
        active: false,
        onClick: () => { activeTab.value = 'reconciliation'; handleFilterByStatus('present'); }
      },
      {
        id: 'late',
        label: 'LATE CLOCK-INS',
        value: `${metrics.value.lateCount}`,
        subtext: 'Exceeded 10–15m grace window',
        active: false,
        onClick: () => { activeTab.value = 'reconciliation'; handleFilterByStatus('late'); }
      },
      {
        id: 'open_exceptions',
        label: 'OPEN EXCEPTIONS',
        value: `${metrics.value.openExceptions}`,
        subtext: 'Missed punches',
        active: true,
        onClick: () => {}
      }
    ];
  }

  // reconciliation & punches (Tabs 1 & 2 in Figma use identical metric cards)
  return [
    {
      id: 'on_duty',
      label: 'ON DUTY',
      value: `${metrics.value.onDutyCount} Staff`,
      subtext: 'Currently clocked in on shift',
      active: selectedStatusFilter.value === 'on_duty' && activeTab.value === 'reconciliation',
      onClick: () => handleFilterByStatus('on_duty')
    },
    {
      id: 'present',
      label: 'PRESENT',
      value: `${metrics.value.presentCount}`,
      subtext: 'Completed scheduled shift',
      active: selectedStatusFilter.value === 'present' && activeTab.value === 'reconciliation',
      onClick: () => handleFilterByStatus('present')
    },
    {
      id: 'late',
      label: 'LATE ARRIVALS',
      value: `${metrics.value.lateCount}`,
      subtext: 'Clocked in after shift grace period',
      active: selectedStatusFilter.value === 'late' && activeTab.value === 'reconciliation',
      onClick: () => handleFilterByStatus('late')
    },
    {
      id: 'open_exceptions',
      label: 'OPEN EXCEPTIONS',
      value: `${metrics.value.openExceptions}`,
      subtext: 'Pending supervisor review',
      active: false,
      onClick: handleSelectExceptionsTab
    }
  ];
});

// ─── Tabs Configuration (Primary BaseTabs Capsule Standard) ───
const attendanceTabs = computed<BaseTabItem<TabKey>[]>(() => [
  { id: 'reconciliation', label: 'Daily Attendance Records', icon: Calendar, count: attendanceDays.value.length },
  { id: 'punches', label: 'Attendance Logs', icon: Fingerprint, count: rawPunches.value.length },
  { id: 'exceptions', label: 'Attendance Exceptions', icon: AlertTriangle, count: exceptions.value.length, badgeVariant: 'warning' }
]);

// ─── Table Columns Standards ───
const reconciliationColumns = ref<ColumnDef[]>([
  { key: 'employee', label: 'Name', visible: true },
  { key: 'shift', label: 'Rostered Shift', visible: true },
  { key: 'clock_in', label: 'Clock In', visible: true },
  { key: 'clock_out', label: 'Clock Out', visible: true },
  { key: 'variance', label: 'Shift Variance', visible: true },
  { key: 'status', label: 'Status', visible: true },
  { key: 'is_locked', label: 'Payroll Lock', visible: true },
  { key: 'actions', label: 'Actions', visible: true }
]);

const logColumns = ref<ColumnDef[]>([
  { key: 'employee', label: 'Name', visible: true },
  { key: 'punched_at', label: 'Punched At', visible: true },
  { key: 'direction', label: 'Direction', visible: true },
  { key: 'device', label: 'Attendance Device (Device)', visible: true },
  { key: 'verification', label: 'Biometric Verification', visible: true },
  { key: 'location', label: 'Work Location', visible: true },
  { key: 'actions', label: 'Actions', visible: true }
]);

const exceptionColumns = ref<ColumnDef[]>([
  { key: 'employee', label: 'Employee', visible: true },
  { key: 'exception_type', label: 'Exception Type', visible: true },
  { key: 'scheduled_vs_actual', label: 'Scheduled vs Actual', visible: true },
  { key: 'employee_reason', label: 'Employee Reason', visible: true },
  { key: 'status', label: 'Status', visible: true },
  { key: 'actions', label: 'Actions', visible: true }
]);

const currentColumns = computed<ColumnDef[]>({
  get() {
    if (activeTab.value === 'reconciliation') return reconciliationColumns.value;
    if (activeTab.value === 'punches') return logColumns.value;
    return exceptionColumns.value;
  },
  set(val) {
    if (activeTab.value === 'reconciliation') reconciliationColumns.value = val;
    else if (activeTab.value === 'punches') logColumns.value = val;
    else exceptionColumns.value = val;
  }
});

const handleToggleColumn = (colKey: string) => {
  const col = currentColumns.value.find(c => c.key === colKey);
  if (col) col.visible = !col.visible;
};

const isColVisible = (key: string) => {
  const col = currentColumns.value.find(c => c.key === key);
  return col ? col.visible !== false : true;
};

// ─── Filtered Data ───
const filteredAttendanceDays = computed(() => {
  return attendanceDays.value.filter(row => {
    const matchesSearch = !searchQuery.value ||
      row.employee_name.toLowerCase().includes(searchQuery.value.toLowerCase()) ||
      row.employee_code.toLowerCase().includes(searchQuery.value.toLowerCase()) ||
      row.employee_role.toLowerCase().includes(searchQuery.value.toLowerCase());

    const matchesEntity = selectedEntityFilter.value === 'all' || String(row.entity_id) === selectedEntityFilter.value;
    const matchesShift = selectedShiftFilter.value === 'all' || String(row.shift_id) === selectedShiftFilter.value;
    const matchesStatus = selectedStatusFilter.value === 'all' || row.day_status === selectedStatusFilter.value;

    return matchesSearch && matchesEntity && matchesShift && matchesStatus;
  });
});

const filteredPunches = computed(() => {
  return rawPunches.value.filter(row => {
    return !searchQuery.value ||
      row.employee_name.toLowerCase().includes(searchQuery.value.toLowerCase()) ||
      row.employee_code.toLowerCase().includes(searchQuery.value.toLowerCase()) ||
      row.device_code.toLowerCase().includes(searchQuery.value.toLowerCase());
  });
});

const filteredExceptions = computed(() => {
  return exceptions.value.filter(row => {
    return !searchQuery.value ||
      row.employee_name.toLowerCase().includes(searchQuery.value.toLowerCase()) ||
      row.employee_code.toLowerCase().includes(searchQuery.value.toLowerCase()) ||
      row.exception_type.toLowerCase().includes(searchQuery.value.toLowerCase());
  });
});

// ─── Paginated Records ───
const paginatedAttendanceDays = computed(() => {
  const start = (currentPage.value - 1) * pageSize.value;
  return filteredAttendanceDays.value.slice(start, start + pageSize.value);
});

const paginatedPunches = computed(() => {
  const start = (currentPage.value - 1) * pageSize.value;
  return filteredPunches.value.slice(start, start + pageSize.value);
});

const paginatedExceptions = computed(() => {
  const start = (currentPage.value - 1) * pageSize.value;
  return filteredExceptions.value.slice(start, start + pageSize.value);
});

const totalRecordsCount = computed(() => {
  if (activeTab.value === 'reconciliation') {
    return filteredAttendanceDays.value.length;
  }
  if (activeTab.value === 'punches') {
    return filteredPunches.value.length;
  }
  return filteredExceptions.value.length;
});

const totalPages = computed(() => {
  return Math.max(1, Math.ceil(totalRecordsCount.value / pageSize.value));
});

const paginationStart = computed(() => {
  if (totalRecordsCount.value === 0) return 0;
  return (currentPage.value - 1) * pageSize.value + 1;
});

const paginationEnd = computed(() => {
  return Math.min(currentPage.value * pageSize.value, totalRecordsCount.value);
});

// ─── Row Selection & Active Tab Slice ───
const selectedRowIds = ref<number[]>([]);

const currentTabItems = computed(() => {
  if (activeTab.value === 'reconciliation') {
    return paginatedAttendanceDays.value;
  }
  if (activeTab.value === 'punches') {
    return paginatedPunches.value;
  }
  return paginatedExceptions.value;
});

const isCurrentTabAllSelected = computed(() => {
  return currentTabItems.value.length > 0 && selectedRowIds.value.length === currentTabItems.value.length;
});

const isCurrentTabIndeterminate = computed(() => {
  return selectedRowIds.value.length > 0 && selectedRowIds.value.length < currentTabItems.value.length;
});

const handleToggleSelectAll = (checked: boolean) => {
  selectedRowIds.value = checked ? currentTabItems.value.map(r => r.id) : [];
};

const handleToggleRow = (id: number) => {
  const idx = selectedRowIds.value.indexOf(id);
  if (idx > -1) selectedRowIds.value.splice(idx, 1);
  else selectedRowIds.value.push(id);
};

watch(activeTab, () => {
  selectedRowIds.value = [];
  currentPage.value = 1;
});

// ─── Sorting ───
const handleToggleSort = () => {
  sortAscending.value = !sortAscending.value;
  if (activeTab.value === 'reconciliation') {
    attendanceDays.value.sort((a, b) => {
      return sortAscending.value 
        ? a.employee_name.localeCompare(b.employee_name)
        : b.employee_name.localeCompare(a.employee_name);
    });
  } else if (activeTab.value === 'punches') {
    rawPunches.value.sort((a, b) => {
      return sortAscending.value
        ? a.employee_name.localeCompare(b.employee_name)
        : b.employee_name.localeCompare(a.employee_name);
    });
  } else if (activeTab.value === 'exceptions') {
    exceptions.value.sort((a, b) => {
      return sortAscending.value
        ? a.employee_name.localeCompare(b.employee_name)
        : b.employee_name.localeCompare(a.employee_name);
    });
  }
  showToast(`Sorted records ${sortAscending.value ? 'A-Z' : 'Z-A'}.`);
};

// ─── Top Level Action Handlers ───
const handleRunAttendance = () => {
  showToast('Running daily attendance synthesis pipeline...');
};

const handleRefreshFeed = () => {
  showToast('Refreshed biometric punch stream from connected devices.');
};

const handleInspectPunch = (punch: AttendanceLogRecord) => {
  showToast(`Inspecting punch record for ${punch.employee_name} (${punch.time_display}).`);
};

// ─── Batch Floating Bar Actions ───
const handleBatchChangeStatus = (status: string) => {
  const count = selectedRowIds.value.length;
  if (status === 'Locked') {
    attendanceDays.value.forEach(d => {
      if (selectedRowIds.value.includes(d.id)) {
        d.is_locked = true;
      }
    });
    showToast(`Locked ${count} attendance day records for payroll.`);
  } else if (status === 'Approved') {
    attendanceDays.value.forEach(d => {
      if (selectedRowIds.value.includes(d.id)) {
        d.day_status = 'present';
        d.variance_text = 'Approved by Supervisor';
      }
    });
    showToast(`Approved ${count} attendance day records.`);
  } else if (status === 'Pending') {
    attendanceDays.value.forEach(d => {
      if (selectedRowIds.value.includes(d.id)) {
        d.is_locked = false;
      }
    });
    showToast(`Unlocked ${count} attendance day records.`);
  } else {
    showToast(`Batch status '${status}' applied to ${count} records.`);
  }
  selectedRowIds.value = [];
};

const handleBatchLockDays = () => {
  const count = selectedRowIds.value.length;
  attendanceDays.value.forEach(d => {
    if (selectedRowIds.value.includes(d.id)) {
      d.is_locked = !d.is_locked;
    }
  });
  showToast(`Toggled lock status on ${count} attendance records.`);
  selectedRowIds.value = [];
};

const handleBatchExport = () => {
  showToast(`Exported ${selectedRowIds.value.length} attendance records to CSV.`);
  selectedRowIds.value = [];
};

// ─── Manual Punch Modal ───
const showManualPunchModal = ref(false);
const manualPunchForm = ref({
  employee_id: '12',
  entity_id: '7',
  date: currentDateIso.value,
  time: '08:30',
  direction: 'in' as 'in' | 'out',
  source: 'manual',
  reason: ''
});

const employeeSelectOptions = [
  { value: '12', label: 'Abebe Kebede (EMP 0012 • Head of Retail)' },
  { value: '14', label: 'Kidst Tesfaye (EMP 0014 • Senior Cashier)' },
  { value: '18', label: 'Mihret Abera (EMP 0018 • Cashier)' },
  { value: '22', label: 'Bethlehem Haile (EMP 0022 • Inventory Controller)' }
];

const handleOpenManualPunch = () => {
  manualPunchForm.value = {
    employee_id: '12',
    entity_id: '7',
    date: currentDateIso.value,
    time: '08:30',
    direction: 'in',
    source: 'manual',
    reason: ''
  };
  showManualPunchModal.value = true;
};

const handleSaveManualPunch = () => {
  const empOption = employeeSelectOptions.find(e => e.value === manualPunchForm.value.employee_id);
  const empName = empOption ? empOption.label.split(' (')[0] : 'Manual Employee';

  const newLog: AttendanceLogRecord = {
    id: Date.now(),
    employee_id: Number(manualPunchForm.value.employee_id),
    employee_name: empName,
    employee_code: `EMP-0${manualPunchForm.value.employee_id}`,
    entity_id: Number(manualPunchForm.value.entity_id),
    entity_name: 'Bole Commercial Branch',
    device_code: 'DEV-MANUAL',
    device_name: 'Manual HR Override Entry',
    direction: manualPunchForm.value.direction,
    source: 'manual',
    punched_at: `${manualPunchForm.value.date}T${manualPunchForm.value.time}:00Z`,
    time_display: `${manualPunchForm.value.time}:00`,
    verification_method: 'Manual Supervisor Keying',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80'
  };

  rawPunches.value.unshift(newLog);
  showManualPunchModal.value = false;
  showToast(`Manual ${manualPunchForm.value.direction.toUpperCase()} punch logged for ${newLog.employee_name}.`);
};

// ─── Detail Navigation & Row Action Menus ───
const handleInspectDay = (row: AttendanceDayRecord) => {
  router.push(`/hr/attendance/${row.id}`);
};

const getDayRowMenuItems = (item: AttendanceDayRecord): DropdownMenuItem[] => {
  const items: DropdownMenuItem[] = [
    {
      key: 'view',
      label: 'View',
      icon: Eye,
      onClick: () => handleInspectDay(item)
    }
  ];

  if (item.day_status === 'late') {
    items.push({
      key: 'create_exception',
      label: 'Add Exception',
      icon: AlertTriangle,
      onClick: () => router.push(`/hr/attendance/${item.id}?createException=1`)
    });
  }

  items.push({ key: 'div-lock', divider: true });
  items.push({
    key: 'toggle_lock',
    label: item.is_locked ? 'Unlock' : 'Lock',
    icon: item.is_locked ? Unlock : Lock,
    onClick: () => {
      item.is_locked = !item.is_locked;
      showToast(
        `${item.employee_name}'s record ${item.is_locked ? 'locked for payroll' : 'unlocked'}.`
      );
    }
  });

  return items;
};

const getExceptionRowMenuItems = (ex: AttendanceExceptionRecord): DropdownMenuItem[] => [
  {
    key: 'regularize',
    label: ex.exception_state === 'open' ? 'Regularize' : 'View',
    icon: ex.exception_state === 'open' ? CheckCircle2 : Eye,
    onClick: () => openRegularizeModal(ex)
  }
];

// ─── Regularize Exception Modal ───
const inspectingException = ref<AttendanceExceptionRecord | null>(null);
const exceptionResolutionForm = ref({
  requested_in: '',
  requested_out: '',
  reviewer_note: ''
});

const openRegularizeModal = (ex: AttendanceExceptionRecord) => {
  inspectingException.value = ex;
  exceptionResolutionForm.value = {
    requested_in: ex.requested_in || '08:30',
    requested_out: ex.requested_out || '17:30',
    reviewer_note: ''
  };
};

const handleResolveException = (ex: AttendanceExceptionRecord, state: 'justified' | 'regularized' | 'rejected') => {
  resolveAttendanceException(ex.id, state, {
    requested_in: exceptionResolutionForm.value.requested_in,
    requested_out: exceptionResolutionForm.value.requested_out,
    reviewer_note: exceptionResolutionForm.value.reviewer_note
  });
  showToast(`Exception for ${ex.employee_name} marked as ${state}.`);
  inspectingException.value = null;
};
</script>

<template>
  <div class="daily-attendance-page" :class="{ 'is-fullscreen': isFullscreen }">
    <!-- Breadcrumb Standard -->
    <div class="breadcrumb-container">
      <AppBreadcrumb :items="breadcrumbItems" />
    </div>

    <!-- ════════════════════════════════════════════════════════════════════════ -->
    <!-- CARD 1: TOP SUMMARY CARD (Figma Node 7221:140238)                        -->
    <!-- ════════════════════════════════════════════════════════════════════════ -->
    <div class="attendance-top-card">
      <!-- Row 1: Date Navigator & Biometric Status (Calendar Navigation Standard + QMT BadgeGroup Figma 5221:28673) -->
      <div class="date-scope-bar">
        <!-- Today Button (Figma 6328:119469: 102x40) -->
        <button type="button" class="btn-today-pill" @click="handleToday">
          <Calendar :size="18" class="icon-calendar" />
          <span>Today</span>
        </button>

        <!-- Circular Date Navigators & Title (Figma 6328:119471) -->
        <div class="month-nav-group">
          <button type="button" class="btn-circle-nav" @click="handlePrevDay" title="Previous Day">
            <ChevronLeft :size="18" />
          </button>
          <span class="nav-date-title">{{ formattedCurrentDate }}</span>
          <button type="button" class="btn-circle-nav" @click="handleNextDay" title="Next Day">
            <ChevronRight :size="18" />
          </button>
        </div>

        <!-- Biometric Sync Badge Group (QMT Team Library Figma Node 5221:28673 / Symbol 5221:3640) -->
        <BadgeGroup
          badgePosition="trailing"
          badgeLabel="Biometric Sync"
          message="3 Devices Online"
          color="success"
          type="modern"
          size="md"
          :dot="true"
          :arrow="false"
          to="/hr/biometric-devices"
          title="View Biometric Devices"
        />
      </div>

      <!-- Row 2: 4 Metric Cards Grid (Dynamic across tabs per Figma 7221:140229, 7221:140393, 7221:140547) -->
      <div class="metrics-grid">
        <MetricCard
          v-for="card in tabMetrics"
          :key="card.id"
          :label="card.label"
          :value="card.value"
          :subtext="card.subtext"
          size="Small"
          :show-menu="false"
        />
      </div>

      <!-- Row 3: Primary BaseTabs Capsule -->
      <div class="top-card-tabs-wrapper">
        <BaseTabs
          v-model="activeTab"
          :tabs="attendanceTabs"
          type="rounded"
          size="sm"
          class="attendance-primary-tabs"
        />
      </div>
    </div>

    <!-- ════════════════════════════════════════════════════════════════════════ -->
    <!-- CARD 2: BOTTOM TABLE CARD (AppDataTable Standard with BasePagination)   -->
    <!-- ════════════════════════════════════════════════════════════════════════ -->
    <div class="attendance-table-section">
      <AppDataTable
        :title="activeTab === 'reconciliation' ? 'Daily Attendance Records' : activeTab === 'punches' ? 'Attendance Logs' : 'Attendance Exceptions'"
        :subtitle="activeTab === 'reconciliation' 
            ? 'Daily attendance ledger synthesized from shift rosters, punch logs, and approved leave.' 
            : activeTab === 'punches' 
              ? 'Raw punch stream capturing device scans, mobile GPS check-ins, and manual entries.' 
              : 'Attendance anomalies including missed punches, late arrivals, and early departures requiring review.'"
        v-model:searchQuery="searchQuery"
        :searchPlaceholder="activeTab === 'reconciliation' ? 'Search attendance...' : activeTab === 'punches' ? 'Search logs...' : 'Search exceptions...'"
        :columns="currentColumns"
        :totalEntries="totalRecordsCount"
        v-model:currentPage="currentPage"
        v-model:perPage="pageSize"
        :perPageOptions="[5, 10, 20, 50]"
        :showPagination="true"
        :showFilter="true"
        :filterCount="selectedEntityFilter !== 'all' || selectedShiftFilter !== 'all' || selectedStatusFilter !== 'all' ? 1 : 0"
        :showSort="true"
        :showColumns="true"
        :showFullscreen="true"
        @toggleColumn="handleToggleColumn"
        @resetFilter="selectedEntityFilter = 'all'; selectedShiftFilter = 'all'; selectedStatusFilter = 'all'; searchQuery = ''"
      >
        <template #header-extra>
          <AppButton 
            v-if="activeTab === 'reconciliation'"
            variant="primary" 
            size="md" 
            @click="handleRunAttendance"
          >
            <template #icon-left><Play :size="16" fill="currentColor" /></template>
            Run Attendance
          </AppButton>
        </template>

        <template #actions>
          <AppButton 
            v-if="activeTab === 'reconciliation'" 
            variant="outline" 
            size="sm" 
            @click="handleOpenManualPunch"
          >
            <template #icon-left><Plus :size="15" /></template>
            Log Manual Punch
          </AppButton>
          <AppButton 
            v-else-if="activeTab === 'punches'" 
            variant="outline" 
            size="sm" 
            @click="handleRefreshFeed"
          >
            <template #icon-left><RotateCcw :size="14" /></template>
            Refresh Feed
          </AppButton>
        </template>

        <template #filter-panel>
          <div class="attendance-filter-panel-row flex items-end gap-3 flex-wrap">
            <div class="w-52">
              <FormSelect
                v-model="selectedEntityFilter"
                label="Facility / Branch"
                :options="entityOptions"
                clearable
                clear-value="all"
              />
            </div>

            <div class="w-52">
              <FormSelect
                v-model="selectedShiftFilter"
                label="Rostered Shift"
                :options="shiftFilterOptions"
                clearable
                clear-value="all"
              />
            </div>

            <div class="w-48">
              <FormSelect
                v-model="selectedStatusFilter"
                label="Status"
                :options="statusFilterOptions"
                clearable
                clear-value="all"
              />
            </div>

            <BaseButton 
              type="button" 
              variant="tertiary-gray"
              size="sm"
              class="mb-0.5"
              @click="selectedEntityFilter = 'all'; selectedShiftFilter = 'all'; selectedStatusFilter = 'all'; searchQuery = ''"
            >
              Reset Filters
            </BaseButton>
          </div>
        </template>

        <template #default>
          <!-- ─── Tab 1: Daily Attendance Records Table (Figma Node 7221:140229) ─── -->
          <div v-if="activeTab === 'reconciliation'" class="table-scroll-wrapper">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-checkbox">
                    <FormCheckbox
                        :model-value="isCurrentTabAllSelected"
                        :indeterminate="isCurrentTabIndeterminate"
                        size="sm"
                        @change="(val) => handleToggleSelectAll(Boolean(val))"
                        aria-label="Select all rows"
                      />
                  </th>
                  <th class="th-row-num">#</th>
                  <th v-if="isColVisible('employee')" class="th-name">
                    <div class="name-header-content">

                      <span>Name</span>
                    </div>
                  </th>
                  <th v-if="isColVisible('shift')">Rostered Shift</th>
                  <th v-if="isColVisible('clock_in')">Clock In</th>
                  <th v-if="isColVisible('clock_out')">Clock Out</th>
                  <th v-if="isColVisible('variance')">Shift Variance</th>
                  <th v-if="isColVisible('status')">Status</th>
                  <th v-if="isColVisible('is_locked')">Status</th>
                  <th v-if="isColVisible('actions')" class="th-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="(item, _rowIdx) in paginatedAttendanceDays"
                  :key="item.id"
                  :class="{ 'row-selected': selectedRowIds.includes(item.id) }"
                  @click="handleInspectDay(item)"
                >
                  <!-- Name (Lead Checkbox + 40px Circular Avatar + Name Stack) -->
                  <td class="td-checkbox" @click.stop>
                    <FormCheckbox
                        :model-value="selectedRowIds.includes(item.id)"
                        size="sm"
                        @change="() => handleToggleRow(item.id)"
                        :aria-label="`Select ${item.employee_name}`"
                      />
                  </td>
                  <td class="td-row-num tabular-nums">{{ ((currentPage - 1) * pageSize) + _rowIdx + 1 }}</td>
                  <td v-if="isColVisible('employee')" class="td-name">
                    <div class="name-cell-content">

                      <div class="avatar-circular">
                        <img v-if="item.avatar" :src="item.avatar" :alt="item.employee_name" class="avatar-img" />
                        <span v-else class="avatar-initials">{{ item.employee_name.split(' ').map(n => n[0]).join('') }}</span>
                      </div>
                      <div class="name-cell-stack">
                        <span class="table-name-primary">{{ item.employee_name }}</span>
                        <span class="table-code-subtext">{{ item.employee_code }} • {{ item.employee_role }}</span>
                      </div>
                    </div>
                  </td>

                  <!-- Rostered Shift -->
                  <td v-if="isColVisible('shift')">
                    <span class="table-name-primary">{{ item.shift_name }}</span>
                  </td>

                  <!-- Clock In -->
                  <td v-if="isColVisible('clock_in')">
                    <span class="variance-text">{{ item.first_in_at || '—' }}</span>
                  </td>

                  <!-- Clock Out -->
                  <td v-if="isColVisible('clock_out')">
                    <span class="variance-text">{{ item.last_out_at || (item.day_status === 'on_duty' ? 'On Duty' : '—') }}</span>
                  </td>

                  <!-- Shift Variance -->
                  <td v-if="isColVisible('variance')">
                    <span class="variance-text">{{ item.variance_text }}</span>
                  </td>

                  <!-- Status: BaseBadge pill-color with dot -->
                  <td v-if="isColVisible('status')">
                    <BaseBadge
                      clickable
                      type="pill-color"
                      :color="getDayStatusBadgeColor(item.day_status)"
                      :dot="item.day_status === 'on_duty'"
                      size="sm"
                      title="Click to change attendance status"
                      @click="handleOpenDayStatusTransition(item)"
                    >
                      {{ formatStatusLabel(item.day_status) }}
                    </BaseBadge>
                  </td>

                  <!-- Lock Status: BaseBadge pill-color with Lock/Unlock Icon (Figma 7221:140229) -->
                  <td v-if="isColVisible('is_locked')">
                    <BaseBadge
                      v-if="item.is_locked"
                      type="pill-color"
                      color="gray"
                      size="sm"
                    >
                      <template #icon-left><Lock :size="12" /></template>
                      Locked
                    </BaseBadge>
                    <BaseBadge
                      v-else
                      type="pill-color"
                      color="success"
                      size="sm"
                    >
                      <template #icon-left><Unlock :size="12" /></template>
                      Open
                    </BaseBadge>
                  </td>

                  <!-- Actions -->
                  <td v-if="isColVisible('actions')" class="td-actions" @click.stop>
                    <BaseDropdownMenu :items="getDayRowMenuItems(item)">
                      <template #trigger="{ toggle }">
                        <button
                          type="button"
                          class="btn-row-action"
                          title="Actions"
                          @click="toggle"
                        >
                          <MoreVertical :size="16" />
                        </button>
                      </template>
                    </BaseDropdownMenu>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- ─── Tab 2: Attendance Logs (Figma Node 7221:140393) ─── -->
          <div v-else-if="activeTab === 'punches'" class="table-scroll-wrapper">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-checkbox">
                    <FormCheckbox
                        :model-value="isCurrentTabAllSelected"
                        :indeterminate="isCurrentTabIndeterminate"
                        size="sm"
                        @change="(val) => handleToggleSelectAll(Boolean(val))"
                        aria-label="Select all rows"
                      />
                  </th>
                  <th class="th-row-num">#</th>
                  <th v-if="isColVisible('employee')" class="th-name">
                    <div class="name-header-content">

                      <span>Name</span>
                    </div>
                  </th>
                  <th v-if="isColVisible('punched_at')">Punched At</th>
                  <th v-if="isColVisible('direction')">Direction</th>
                  <th v-if="isColVisible('device')">Attendance Device (Device)</th>
                  <th v-if="isColVisible('verification')">Biometric Verification</th>
                  <th v-if="isColVisible('location')">Work Location</th>
                  <th v-if="isColVisible('actions')" class="th-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="(item, _rowIdx) in paginatedPunches"
                  :key="item.id"
                  :class="{ 'row-selected': selectedRowIds.includes(item.id) }"
                  @click="handleInspectPunch(item)"
                >
                  <!-- Name (Lead Checkbox + Avatar + Name Stack) -->
                  <td class="td-checkbox" @click.stop>
                    <FormCheckbox
                        :model-value="selectedRowIds.includes(item.id)"
                        size="sm"
                        @change="() => handleToggleRow(item.id)"
                        :aria-label="`Select ${item.employee_name}`"
                      />
                  </td>
                  <td class="td-row-num tabular-nums">{{ ((currentPage - 1) * pageSize) + _rowIdx + 1 }}</td>
                  <td v-if="isColVisible('employee')" class="td-name">
                    <div class="name-cell-content">

                      <div class="avatar-circular">
                        <img v-if="item.avatar" :src="item.avatar" :alt="item.employee_name" class="avatar-img" />
                        <span v-else class="avatar-initials">{{ item.employee_name.split(' ').map(n => n[0]).join('') }}</span>
                      </div>
                      <div class="name-cell-stack">
                        <span class="table-name-primary">{{ item.employee_name }}</span>
                        <span class="table-code-subtext">{{ item.employee_code }} • {{ item.employee_role }}</span>
                      </div>
                    </div>
                  </td>

                  <!-- Punched At -->
                  <td v-if="isColVisible('punched_at')">
                    <span class="variance-text">{{ item.time_display }}</span>
                  </td>

                  <!-- Direction -->
                  <td v-if="isColVisible('direction')">
                    <BaseBadge
                      v-if="item.direction === 'out'"
                      type="pill-color"
                      color="primary"
                      size="sm"
                    >
                      <template #icon-left><ArrowUpRight :size="12" /></template>
                      Out
                    </BaseBadge>
                    <BaseBadge
                      v-else
                      type="pill-color"
                      color="success"
                      size="sm"
                    >
                      <template #icon-left><ArrowDownLeft :size="12" /></template>
                      In
                    </BaseBadge>
                  </td>

                  <!-- Attendance Device (Device) -->
                  <td v-if="isColVisible('device')">
                    <span class="table-name-primary">{{ item.device_name }}</span>
                  </td>

                  <!-- Biometric Verification -->
                  <td v-if="isColVisible('verification')">
                    <span class="variance-text">{{ item.verification_method }}</span>
                  </td>

                  <!-- Work Location -->
                  <td v-if="isColVisible('location')">
                    <span class="variance-text">{{ item.entity_name }}</span>
                  </td>

                  <!-- Actions -->
                  <td v-if="isColVisible('actions')" class="td-actions" @click.stop>
                    <button
                      type="button"
                      class="btn-row-action"
                      @click="handleInspectPunch(item)"
                      title="Inspect Punch Record"
                    >
                      <MoreVertical :size="16" />
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- ─── Tab 3: Attendance Exceptions (Figma Node 7221:140547) ─── -->
          <div v-else-if="activeTab === 'exceptions'" class="table-scroll-wrapper">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-checkbox">
                    <FormCheckbox
                        :model-value="isCurrentTabAllSelected"
                        :indeterminate="isCurrentTabIndeterminate"
                        size="sm"
                        @change="(val) => handleToggleSelectAll(Boolean(val))"
                        aria-label="Select all rows"
                      />
                  </th>
                  <th class="th-row-num">#</th>
                  <th v-if="isColVisible('employee')" class="th-name">
                    <div class="name-header-content">

                      <span>Employee</span>
                    </div>
                  </th>
                  <th v-if="isColVisible('exception_type')">Exception Type</th>
                  <th v-if="isColVisible('scheduled_vs_actual')">Scheduled vs Actual</th>
                  <th v-if="isColVisible('employee_reason')">Employee Reason</th>
                  <th v-if="isColVisible('status')">Status</th>
                  <th v-if="isColVisible('actions')" class="th-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="(ex, _rowIdx) in paginatedExceptions"
                  :key="ex.id"
                  :class="{ 'row-selected': selectedRowIds.includes(ex.id) }"
                  @click="openRegularizeModal(ex)"
                >
                  <!-- Employee (Lead Checkbox + Avatar + Name Stack) -->
                  <td class="td-checkbox" @click.stop>
                    <FormCheckbox
                        :model-value="selectedRowIds.includes(ex.id)"
                        size="sm"
                        @change="() => handleToggleRow(ex.id)"
                        :aria-label="`Select ${ex.employee_name}`"
                      />
                  </td>
                  <td class="td-row-num tabular-nums">{{ ((currentPage - 1) * pageSize) + _rowIdx + 1 }}</td>
                  <td v-if="isColVisible('employee')" class="td-name">
                    <div class="name-cell-content">

                      <div class="avatar-circular">
                        <img v-if="ex.avatar" :src="ex.avatar" :alt="ex.employee_name" class="avatar-img" />
                        <span v-else class="avatar-initials">{{ ex.employee_name.split(' ').map(n => n[0]).join('') }}</span>
                      </div>
                      <div class="name-cell-stack">
                        <span class="table-name-primary">{{ ex.employee_name }}</span>
                        <span class="table-code-subtext">{{ ex.employee_code }} • {{ ex.employee_role }}</span>
                      </div>
                    </div>
                  </td>

                  <!-- Exception Type: BaseBadge pill-color standard -->
                  <td v-if="isColVisible('exception_type')">
                    <BaseBadge
                      type="pill-color"
                      :color="getExceptionTypeColor(ex.exception_type)"
                      size="sm"
                    >
                      {{ formatExceptionType(ex.exception_type) }}
                    </BaseBadge>
                  </td>

                  <!-- Scheduled vs Actual -->
                  <td v-if="isColVisible('scheduled_vs_actual')">
                    <span class="variance-text">{{ ex.scheduled_time }} - {{ ex.actual_time }}</span>
                  </td>

                  <!-- Employee Reason -->
                  <td v-if="isColVisible('employee_reason')">
                    <span class="variance-text">{{ ex.employee_note || 'No note provided' }}</span>
                  </td>

                  <!-- Status -->
                  <td v-if="isColVisible('status')">
                    <BaseBadge
                      clickable
                      type="pill-color"
                      :color="getExceptionStateColor(ex.exception_state)"
                      size="sm"
                      title="Click to change exception status"
                      @click="handleOpenExceptionStatusTransition(ex)"
                    >
                      {{ formatExceptionState(ex.exception_state) }}
                    </BaseBadge>
                  </td>

                  <!-- Actions -->
                  <td v-if="isColVisible('actions')" class="td-actions" @click.stop>
                    <BaseDropdownMenu :items="getExceptionRowMenuItems(ex)">
                      <template #trigger="{ toggle }">
                        <button
                          type="button"
                          class="btn-row-action"
                          title="Actions"
                          @click="toggle"
                        >
                          <MoreVertical :size="16" />
                        </button>
                      </template>
                    </BaseDropdownMenu>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

        </template>
      </AppDataTable>
    </div>

    <!-- Quick Manual Punch Modal -->
    <QuickCreateModal
      :show="showManualPunchModal"
      title="Log Manual Punch Entry"
      :show-expand-button="false"
      @close="showManualPunchModal = false"
      @save="handleSaveManualPunch"
    >
      <div class="quick-form-body">
        <FormSelect
          v-model="manualPunchForm.employee_id"
          label="Employee"
          :options="employeeSelectOptions"
          placeholder="Select Employee"
          required
        />

        <FormSelect
          v-model="manualPunchForm.entity_id"
          label="Punch Location / Branch"
          :options="entityOptions.filter(e => e.value !== 'all')"
          placeholder="Select Branch"
          required
        />

        <div class="form-2col-row">
          <FormInput
            v-model="manualPunchForm.date"
            label="Punch Date"
            type="date"
            required
          />

          <FormInput
            v-model="manualPunchForm.time"
            label="Punch Time"
            type="time"
            required
          />
        </div>

        <FormSelect
          v-model="manualPunchForm.direction"
          label="Punch Direction"
          :options="[
            { value: 'in', label: 'Clock-In (Shift Arrival)' },
            { value: 'out', label: 'Clock-Out (Shift Departure)' }
          ]"
          placeholder="Select Direction"
          required
        />

        <FormTextarea
          v-model="manualPunchForm.reason"
          label="Operational Reason / Justification"
          :rows="2"
        />
      </div>
    </QuickCreateModal>

    <!-- Column Visibility Modal -->
    <div v-if="showColumnsModal" class="modal-backdrop" @click="showColumnsModal = false">
      <div class="columns-modal-box" @click.stop>
        <div class="modal-header">
          <span class="modal-title">Customize Table Columns</span>
          <button type="button" class="btn-close-modal" @click="showColumnsModal = false">
            <X :size="16" />
          </button>
        </div>
        <div class="columns-checklist">
          <div 
            v-for="col in currentColumns" 
            :key="col.key"
            class="column-check-item"
          >
            <FormCheckbox 
              :model-value="col.visible" 
              :label="col.label"
              size="sm"
              @change="() => handleToggleColumn(col.key)" 
            />
          </div>
        </div>
        <div class="modal-footer-row">
          <AppButton variant="primary" size="sm" @click="showColumnsModal = false">
            Done
          </AppButton>
        </div>
      </div>
    </div>

    <!-- Exception Regularization Modal -->
    <div v-if="inspectingException" class="modal-backdrop" @click="inspectingException = null">
      <div class="details-modal-box" @click.stop>
        <div class="modal-header">
          <span class="modal-title">Attendance Exception Regularization</span>
          <button type="button" class="btn-close-modal" @click="inspectingException = null">
            <X :size="16" />
          </button>
        </div>

        <div class="modal-content-grid">
          <div class="info-group">
            <span class="info-label">Employee</span>
            <span class="info-val-bold">{{ inspectingException.employee_name }}</span>
            <span class="info-sub">{{ inspectingException.employee_code }} • {{ inspectingException.entity_name }}</span>
          </div>

          <div class="info-group">
            <span class="info-label">Exception Anomaly</span>
            <div class="mt-1">
              <BaseBadge type="pill-color" :color="getExceptionTypeColor(inspectingException.exception_type)" :dot="true" size="sm">
                {{ formatExceptionType(inspectingException.exception_type) }}
              </BaseBadge>
            </div>
          </div>

          <div class="info-group">
            <span class="info-label">Scheduled Time Window</span>
            <span class="info-val">{{ inspectingException.scheduled_time }}</span>
          </div>

          <div class="info-group">
            <span class="info-label">Actual Punch Stream</span>
            <span class="info-val">{{ inspectingException.actual_time }}</span>
          </div>

          <div class="info-group full-width">
            <span class="info-label">Employee Justification Note</span>
            <p class="info-justification">{{ inspectingException.employee_note || 'No explanation submitted.' }}</p>
          </div>

          <div class="review-box full-width">
            <h4 class="review-box-title">Apply Regularized Punch Overrides to Attendance Day</h4>
            <div class="review-grid">
              <FormInput
                v-model="exceptionResolutionForm.requested_in"
                label="Approved Clock-In Time"
                type="time"
              />
              <FormInput
                v-model="exceptionResolutionForm.requested_out"
                label="Approved Clock-Out Time"
                type="time"
              />
            </div>

            <div class="full-width mt-3">
              <FormTextarea
                v-model="exceptionResolutionForm.reviewer_note"
                label="Supervisor Resolution Note / Audit"
                :rows="2"
              />
            </div>
          </div>
        </div>

        <div class="modal-footer-row">
          <AppButton variant="outline" size="sm" @click="inspectingException = null">
            Cancel
          </AppButton>
          <AppButton
            variant="destructive"
            size="sm"
            @click="handleResolveException(inspectingException, 'rejected')"
          >
            <template #icon-left><XCircle :size="14" /></template>
            <span>Reject Justification</span>
          </AppButton>
          <AppButton
            variant="outline"
            size="sm"
            @click="handleResolveException(inspectingException, 'justified')"
          >
            Mark Justified
          </AppButton>
          <AppButton
            variant="primary"
            size="sm"
            @click="handleResolveException(inspectingException, 'regularized')"
          >
            <template #icon-left><CheckCircle2 :size="14" /></template>
            <span>Regularize &amp; Apply</span>
          </AppButton>
        </div>
      </div>
    </div>

    <!-- Floating Batch Action Bar -->
    <TableFloatingBar
      v-if="activeTab === 'reconciliation' || activeTab === 'punches'"
      :show="selectedRowIds.length > 0"
      :selected-count="selectedRowIds.length"
      :total-count="currentTabItems.length"
      :show-duplicate="false"
      :show-edit="false"
      :show-delete="false"
      :show-change-status="true"
      @change-status="handleBatchChangeStatus"
      @deactivate="handleBatchLockDays"
      @export="handleBatchExport"
      @close="selectedRowIds = []"
      @select-all="handleToggleSelectAll(true)"
    />
  </div>
</template>

<style scoped>
.daily-attendance-page {
  display: flex;
  flex-direction: column;
  gap: 24px;
  padding: 0;
  min-height: 100vh;
}

.daily-attendance-page.is-fullscreen {
  position: fixed;
  inset: 0;
  z-index: 1000;
  background-color: var(--alias-color-background-surface-elevated, #ffffff) !important;
  padding: 24px;
  overflow-y: auto;
}

.breadcrumb-container {
  display: flex;
  align-items: center;
}

/* ════════════════════════════════════════════════════════════════════════════ */
/* CARD 1: TOP SUMMARY CARD (Figma Node 7221:140238)                           */
/* ════════════════════════════════════════════════════════════════════════════ */
.attendance-top-card {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 16px;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
  box-shadow: 0 1px 2px rgba(10, 13, 18, 0.05);
}

.date-scope-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 12px 16px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
}

.btn-today-pill {
  height: 40px;
  padding: 0 16px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-primary, #d4d4d4);
  border-radius: 8px;
  color: var(--alias-color-text-secondary, #404040);
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  box-shadow: 0px 1px 2px 0px rgba(10, 13, 18, 0.05);
  transition: all 0.15s ease;
}

.btn-today-pill:hover {
  background: var(--alias-color-background-primary, #fafafa);
  border-color: var(--alias-color-border-primary, #d4d4d4);
}

.icon-calendar {
  color: var(--alias-color-text-secondary, #404040);
}

.month-nav-group {
  display: flex;
  align-items: center;
  gap: 16px;
}

.btn-circle-nav {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  border: 1px solid var(--alias-color-border-primary, #d4d4d4);
  background: var(--alias-color-background-surface-elevated, #ffffff);
  color: var(--alias-color-text-secondary, #404040);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0px 1px 2px 0px rgba(10, 13, 18, 0.05);
  transition: all 0.15s ease;
}

.btn-circle-nav:hover {
  background: var(--alias-color-background-primary, #fafafa);
  border-color: var(--alias-color-border-primary, #d4d4d4);
}

.nav-date-title {
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  min-width: 180px;
  text-align: center;
}


/* Metrics Grid */
.metrics-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}

@media (max-width: 1024px) {
  .metrics-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .metrics-grid {
    grid-template-columns: 1fr;
  }
}

/* Primary Tabs Wrapper in Top Card */
.top-card-tabs-wrapper {
  margin-top: 8px;
  display: flex;
  align-items: center;
}

/* ════════════════════════════════════════════════════════════════════════════ */
/* CARD 2: BOTTOM TABLE SECTION (AppDataTable Standard)                         */
/* ════════════════════════════════════════════════════════════════════════════ */
.attendance-table-section {
  width: 100%;
}

.attendance-filter-panel-row {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 14px 16px;
  background: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  flex-wrap: wrap;
  width: 100%;
}

.filter-group {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.filter-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.filter-select {
  height: 34px;
  padding: 0 10px;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-secondary, #404040);
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 6px;
  outline: none;
  cursor: pointer;
}

.btn-reset-filters {
  margin-top: 18px;
  padding: 6px 12px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
  background: transparent;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 6px;
  cursor: pointer;
}

.btn-reset-filters:hover {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  color: var(--alias-color-text-secondary, #404040);
}

/* Table Scroll Wrapper */
.table-scroll-wrapper {
  overflow-x: auto;
  width: 100%;
}

/* Table Design */
.erp-table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--qmt-font-size-sm, 13px);
  text-align: left;
}

.erp-table thead tr {
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.erp-table th {
  padding: 12px 14px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  color: var(--alias-color-text-tertiary, #737373);
  white-space: nowrap;
  background: var(--alias-color-background-primary, #fafafa);
}

.erp-table tbody tr {
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  transition: background 0.15s ease;
  cursor: pointer;
}

.erp-table tbody tr:hover {
  background: var(--alias-color-background-primary, #fafafa);
}

.erp-table tbody tr:last-child {
  border-bottom: none;
}

.erp-table td {
  padding: 14px 14px;
  vertical-align: middle;
}

.th-name {
  min-width: 240px;
}

.td-name {
  min-width: 240px;
}

.name-header-content {
  display: inline-flex;
  align-items: center;
  gap: 12px;
}

.name-cell-content {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.name-cell-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.table-name-primary {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.table-code-subtext {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.text-positive {
  color: var(--alias-color-icon-success, #009966);
}

.th-actions, .td-actions {
  width: 60px;
  text-align: right;
  padding-right: 14px;
}

/* Employee Identity Cell (Circular 40px Avatar) */
.employee-identity-cell {
  display: flex;
  align-items: center;
  gap: 12px;
}

.avatar-circular {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  overflow: hidden;
  background: var(--alias-color-background-tertiary, #e5e5e5);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.avatar-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.avatar-initials {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.identity-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.employee-name-text {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.employee-meta-text {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.shift-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.shift-name-text {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.shift-time-text {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.punch-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.punch-time-val {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.device-tag {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.variance-text {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
}

.text-tertiary {
  color: var(--alias-color-text-tertiary, #737373);
  font-size: var(--qmt-font-size-sm, 13px);
}

/* Status Pills (Figma QMT System) */











.lock-pill.open {
  background: var(--alias-color-background-success-surface, #ecfdf5);
  color: var(--alias-color-text-success, #007a55);
  border: 1px solid var(--alias-color-border-success-strong, #00bc7d);
}

.lock-pill.locked {
  background: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-tertiary, #737373);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.btn-row-action {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border-radius: 6px;
  background: transparent;
  border: none;
  color: var(--alias-color-text-tertiary, #737373);
  cursor: pointer;
  outline: none !important;
  box-shadow: none !important;
  -webkit-tap-highlight-color: transparent !important;
  transition: all 0.15s ease;
}
.btn-row-action:hover {
  background: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-secondary, #404040);
}

/* Direction Badge for Raw Punches */
.direction-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 8px;
  border-radius: 6px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
}

.direction-badge.dir-in {
  background: var(--alias-color-background-success-surface, #ecfdf5);
  color: var(--alias-color-text-success, #007a55);
}

.direction-badge.dir-out {
  background: var(--alias-color-background-warning-surface, #fffbeb);
  color: var(--alias-color-text-warning, #bb4d00);
}

/* Exception Type Pill */
.exception-type-pill {
  display: inline-flex;
  align-items: center;
  padding: 3px 8px;
  border-radius: 6px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  background: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-secondary, #404040);
}

.exception-actions-row {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.btn-regularize-approve {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 10px;
  border-radius: 6px;
  background: var(--alias-color-background-brand-blue-surface, #f1f7fe);
  border: 1px solid var(--alias-color-border-brand-subtle, #bddbfa);
  color: var(--alias-color-text-brand-primary, #0b529c);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  cursor: pointer;
}
.btn-regularize-approve:hover {
  background: var(--alias-color-background-brand-blue-subtle, #e1eefd);
}

.btn-regularize-reject {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: 6px;
  background: var(--alias-color-background-error-surface, #fef2f2);
  border: 1px solid var(--alias-color-border-error, #ffa2a2);
  color: var(--alias-color-text-error, #c10007);
  cursor: pointer;
}
.btn-regularize-reject:hover {
  background: var(--alias-color-background-error-subtle, #ffe2e2);
}


/* Modals */
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.45);
  display: flex;
  align-items: flex-start;
  justify-content: center;
  z-index: 2000;
  padding: var(--qmt-modal-top-offset, clamp(48px, 7vh, 72px)) 24px var(--qmt-modal-bottom-offset, 40px);
}

.details-modal-box {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border-radius: 12px;
  box-shadow: 0 10px 25px rgba(0, 0, 0, 0.15);
  width: 100%;
  max-width: 640px;
  overflow: hidden;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  max-height: var(--qmt-modal-max-height, calc(100vh - 112px));
  display: flex;
  flex-direction: column;
}

.columns-modal-box {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border-radius: 12px;
  box-shadow: 0 10px 25px rgba(0, 0, 0, 0.15);
  width: 100%;
  max-width: 380px;
  overflow: hidden;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.modal-title {
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.btn-close-modal {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  background: transparent;
  border: none;
  color: var(--alias-color-text-tertiary, #737373);
  cursor: pointer;
}

.btn-close-modal:hover {
  background: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-secondary, #404040);
}

.columns-checklist {
  padding: 16px 20px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.column-check-item {
  display: flex;
  align-items: center;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  cursor: pointer;
}

.column-check-item :deep(.qmt-checkbox-wrapper) {
  width: 100%;
  margin: 0;
  padding: 0;
}

.column-check-item :deep(.qmt-checkbox-label) {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
}

.modal-content-grid {
  padding: 20px;
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
}

.info-group {
  display: flex;
  flex-direction: column;
}

.info-group.full-width {
  grid-column: span 2;
}

.info-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
  margin-bottom: 4px;
}

.info-val {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
}

.info-val-bold {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.info-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  margin-top: 2px;
}

.info-justification {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  background: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 6px;
  padding: 8px 12px;
  margin: 4px 0 0;
}

.review-box {
  background: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  padding: 14px;
  margin-top: 6px;
}

.review-box-title {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  margin: 0 0 10px;
}

.review-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.form-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.modal-input {
  height: 36px;
  padding: 0 10px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 6px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
}

.modal-textarea {
  width: 100%;
  padding: 8px 10px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 6px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  resize: vertical;
}

.modal-footer-row {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  padding: var(--qmt-modal-footer-padding, 12px 24px);
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background: var(--alias-color-background-primary, #fafafa);
}

.quick-form-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.form-2col-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.fade-slide-enter-active,
.fade-slide-leave-active {
  transition: all 0.2s ease;
}

.fade-slide-enter-from,
.fade-slide-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}

@keyframes pulse {
  0% { transform: scale(0.95); opacity: 0.8; }
  50% { transform: scale(1.15); opacity: 1; }
  100% { transform: scale(0.95); opacity: 0.8; }
}
</style>
