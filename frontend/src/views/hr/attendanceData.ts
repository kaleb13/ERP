import { ref } from 'vue';

export type BadgeColor =
  | 'primary'
  | 'brand'
  | 'gray'
  | 'error'
  | 'warning'
  | 'success'
  | 'blue'
  | 'indigo'
  | 'purple'
  | 'pink'
  | 'orange'
  | 'ocean'
  | 'sunset';

// ─── Types conforming to HR_Schema_final-v4.sql Section 7 ─────────────────────
export type AttendanceDayStatus =
  | 'present'
  | 'absent'
  | 'late'
  | 'early_leave'
  | 'half_day'
  | 'on_leave'
  | 'holiday'
  | 'weekend'
  | 'on_duty'
  | 'scheduled';

export type AttendanceExceptionType =
  | 'missed_punch'
  | 'late_arrival'
  | 'early_departure'
  | 'unscheduled_absence'
  | 'device_mismatch';

export type AttendanceExceptionState = 'open' | 'justified' | 'rejected' | 'regularized';

export interface AttendanceDayRecord {
  id: number;
  employee_id: number;
  employee_name: string;
  employee_code: string;
  employee_role: string;
  org_unit_name: string;
  /** Reflects core UserDetail.party_id linkage — an employee may have no ERP login user */
  has_system_account: boolean;
  entity_id: number;
  entity_name: string;
  date: string;
  shift_id: number | null;
  shift_name: string;
  scheduled_start: string;
  scheduled_end: string;
  day_status: AttendanceDayStatus;
  first_in_at: string | null;
  first_in_device: string | null;
  last_out_at: string | null;
  last_out_device: string | null;
  scheduled_minutes: number;
  worked_minutes: number;
  late_minutes: number;
  early_leave_minutes: number;
  overtime_minutes: number;
  leave_request_id?: number | null;
  variance_text: string;
  is_locked: boolean;
  recalculated_at?: string;
  avatar?: string;
}

export interface AttendanceLogRecord {
  id: number;
  employee_id: number;
  employee_name: string;
  employee_code: string;
  employee_role?: string;
  entity_id: number;
  entity_name: string;
  device_code: string;
  device_name: string;
  direction: 'in' | 'out';
  source: 'device' | 'mobile' | 'web' | 'manual';
  punched_at: string;
  time_display: string;
  verification_method: string;
  avatar?: string;
}

export interface AttendanceExceptionRecord {
  id: number;
  employee_id: number;
  employee_name: string;
  employee_code: string;
  employee_role?: string;
  entity_id?: number;
  entity_name: string;
  attendance_day_id: number;
  date: string;
  exception_type: AttendanceExceptionType;
  exception_state: AttendanceExceptionState;
  scheduled_time: string;
  actual_time: string;
  employee_note?: string;
  requested_in?: string;
  requested_out?: string;
  submitted_by_hr?: boolean;
  reviewer_name?: string;
  reviewed_at?: string;
  resolution_note?: string;
  avatar?: string;
}

export const ATTENDANCE_EXCEPTION_TYPE_OPTIONS: { value: AttendanceExceptionType; label: string }[] = [
  { value: 'late_arrival', label: 'Late Arrival' },
  { value: 'missed_punch', label: 'Missed Punch' },
  { value: 'early_departure', label: 'Early Departure' },
  { value: 'unscheduled_absence', label: 'Unscheduled Absence' },
  { value: 'device_mismatch', label: 'Device Mismatch' }
];

// ─── Shared Reactive Datasets ────────────────────────────────────────────────
export const attendanceDaysStore = ref<AttendanceDayRecord[]>([
  {
    id: 810221,
    employee_id: 12,
    employee_name: 'Abebe Kebede',
    employee_code: 'EMP 0012',
    employee_role: 'Head of Retail',
    org_unit_name: 'Retail Operations',
    has_system_account: true,
    entity_id: 7,
    entity_name: 'Bole Commercial Branch',
    date: '2026-07-27',
    shift_id: 3,
    shift_name: 'Retail Evening',
    scheduled_start: '14:30',
    scheduled_end: '22:30',
    day_status: 'on_duty',
    first_in_at: '14:26',
    first_in_device: 'DEV-BOLE-01',
    last_out_at: '22:30',
    last_out_device: null,
    scheduled_minutes: 480,
    worked_minutes: 270,
    late_minutes: 0,
    early_leave_minutes: 0,
    overtime_minutes: 0,
    variance_text: 'Punctual (-4m Early In)',
    is_locked: false,
    recalculated_at: '2026-07-27 15:00',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80'
  },
  {
    id: 810222,
    employee_id: 14,
    employee_name: 'Kidst Tesfaye',
    employee_code: 'EMP 0014',
    employee_role: 'Senior Cashier',
    org_unit_name: 'Customer Cashiers',
    has_system_account: true,
    entity_id: 7,
    entity_name: 'Bole Commercial Branch',
    date: '2026-07-27',
    shift_id: 2,
    shift_name: 'Retail Morning',
    scheduled_start: '07:00',
    scheduled_end: '15:00',
    day_status: 'present',
    first_in_at: '06:55',
    first_in_device: 'DEV-BOLE-01',
    last_out_at: '15:02',
    last_out_device: 'DEV-BOLE-01',
    scheduled_minutes: 480,
    worked_minutes: 487,
    late_minutes: 0,
    early_leave_minutes: 0,
    overtime_minutes: 60,
    variance_text: 'Completed (+60m OT approved)',
    is_locked: true,
    recalculated_at: '2026-07-27 15:15',
    avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80'
  },
  {
    id: 810223,
    employee_id: 18,
    employee_name: 'Mihret Abera',
    employee_code: 'EMP 0018',
    employee_role: 'Cashier',
    org_unit_name: 'Customer Cashiers',
    has_system_account: false,
    entity_id: 7,
    entity_name: 'Bole Commercial Branch',
    date: '2026-07-27',
    shift_id: 2,
    shift_name: 'Retail Morning',
    scheduled_start: '07:00',
    scheduled_end: '15:00',
    day_status: 'late',
    first_in_at: '07:18',
    first_in_device: 'DEV-BOLE-01',
    last_out_at: '15:05',
    last_out_device: 'DEV-BOLE-01',
    scheduled_minutes: 480,
    worked_minutes: 467,
    late_minutes: 18,
    early_leave_minutes: 0,
    overtime_minutes: 0,
    variance_text: '+18m Late Clock-In',
    is_locked: false,
    recalculated_at: '2026-07-27 15:10',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80'
  },
  {
    id: 810224,
    employee_id: 22,
    employee_name: 'Bethlehem Haile',
    employee_code: 'EMP 0022',
    employee_role: 'Inventory Controller',
    org_unit_name: 'Warehouse & Inventory',
    has_system_account: true,
    entity_id: 7,
    entity_name: 'Bole Commercial Branch',
    date: '2026-07-27',
    shift_id: 5,
    shift_name: 'Shop Split',
    scheduled_start: '09:00',
    scheduled_end: '20:00',
    day_status: 'on_duty',
    first_in_at: '08:58',
    first_in_device: 'DEV-BOLE-01',
    last_out_at: null,
    last_out_device: null,
    scheduled_minutes: 480,
    worked_minutes: 360,
    late_minutes: 0,
    early_leave_minutes: 0,
    overtime_minutes: 0,
    variance_text: 'On Duty (Mid-day break)',
    is_locked: false,
    recalculated_at: '2026-07-27 14:30',
    avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80'
  },
  {
    id: 810225,
    employee_id: 9,
    employee_name: 'Almaz Mengistu',
    employee_code: 'EMP 0009',
    employee_role: 'HR Operations Lead',
    org_unit_name: 'Human Resources',
    has_system_account: true,
    entity_id: 3,
    entity_name: 'Haleta Addis Ababa HQ',
    date: '2026-07-27',
    shift_id: 1,
    shift_name: 'Office Day',
    scheduled_start: '08:30',
    scheduled_end: '17:30',
    day_status: 'present',
    first_in_at: '08:28',
    first_in_device: 'DEV-HQ-01',
    last_out_at: '17:35',
    last_out_device: 'DEV-HQ-01',
    scheduled_minutes: 480,
    worked_minutes: 487,
    late_minutes: 0,
    early_leave_minutes: 0,
    overtime_minutes: 120,
    variance_text: 'Completed (+2.0h OT approved)',
    is_locked: true,
    recalculated_at: '2026-07-27 17:45',
    avatar: 'https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?w=150&auto=format&fit=crop&q=80'
  },
  {
    id: 810226,
    employee_id: 11,
    employee_name: 'Kassahun Bekele',
    employee_code: 'EMP 0011',
    employee_role: 'Facilities Officer',
    org_unit_name: 'Administration',
    has_system_account: true,
    entity_id: 3,
    entity_name: 'Haleta Addis Ababa HQ',
    date: '2026-07-27',
    shift_id: 1,
    shift_name: 'Office Day',
    scheduled_start: '08:30',
    scheduled_end: '17:30',
    day_status: 'on_leave',
    first_in_at: null,
    first_in_device: null,
    last_out_at: null,
    last_out_device: null,
    scheduled_minutes: 480,
    worked_minutes: 0,
    late_minutes: 0,
    early_leave_minutes: 0,
    overtime_minutes: 0,
    leave_request_id: 1002,
    variance_text: 'Approved Annual Leave',
    is_locked: true,
    recalculated_at: '2026-07-27 08:35',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80'
  },
  {
    id: 810227,
    employee_id: 7,
    employee_name: 'Tewodros Kassahun',
    employee_code: 'EMP 0007',
    employee_role: 'Security Guard',
    org_unit_name: 'Plant Security',
    has_system_account: false,
    entity_id: 9,
    entity_name: 'Hawassa Industrial Plant',
    date: '2026-07-27',
    shift_id: 4,
    shift_name: 'Night Guard',
    scheduled_start: '22:00',
    scheduled_end: '06:00',
    day_status: 'scheduled',
    first_in_at: null,
    first_in_device: null,
    last_out_at: null,
    last_out_device: null,
    scheduled_minutes: 480,
    worked_minutes: 0,
    late_minutes: 0,
    early_leave_minutes: 0,
    overtime_minutes: 0,
    variance_text: 'Starts tonight at 22:00',
    is_locked: false,
    recalculated_at: '2026-07-27 06:00',
    avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&auto=format&fit=crop&q=80'
  },
  {
    id: 810228,
    employee_id: 8,
    employee_name: 'Mulugeta Belete',
    employee_code: 'EMP 0008',
    employee_role: 'Night Guard Lead',
    org_unit_name: 'Plant Security',
    has_system_account: false,
    entity_id: 9,
    entity_name: 'Hawassa Industrial Plant',
    date: '2026-07-27',
    shift_id: 4,
    shift_name: 'Night Guard',
    scheduled_start: '22:00',
    scheduled_end: '06:00',
    day_status: 'absent',
    first_in_at: null,
    first_in_device: null,
    last_out_at: null,
    last_out_device: null,
    scheduled_minutes: 480,
    worked_minutes: 0,
    late_minutes: 0,
    early_leave_minutes: 0,
    overtime_minutes: 0,
    variance_text: 'Unscheduled Absence',
    is_locked: false,
    recalculated_at: '2026-07-27 23:00',
    avatar: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=150&auto=format&fit=crop&q=80'
  },
  {
    id: 810229,
    employee_id: 25,
    employee_name: 'Selamawit Desta',
    employee_code: 'EMP 0025',
    employee_role: 'Quality Inspector',
    org_unit_name: 'Manufacturing Quality',
    has_system_account: false,
    entity_id: 9,
    entity_name: 'Hawassa Industrial Plant',
    date: '2026-07-27',
    shift_id: 1,
    shift_name: 'Office Day',
    scheduled_start: '08:30',
    scheduled_end: '17:30',
    day_status: 'scheduled',
    first_in_at: null,
    first_in_device: null,
    last_out_at: null,
    last_out_device: null,
    scheduled_minutes: 480,
    worked_minutes: 0,
    late_minutes: 0,
    early_leave_minutes: 0,
    overtime_minutes: 0,
    variance_text: 'Rostered shift scheduled',
    is_locked: false,
    recalculated_at: '2026-07-27 08:30',
    avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&auto=format&fit=crop&q=80'
  },
  {
    id: 810230,
    employee_id: 31,
    employee_name: 'Henok Tadesse',
    employee_code: 'EMP 0031',
    employee_role: 'Maintenance Tech',
    org_unit_name: 'Plant Maintenance',
    has_system_account: false,
    entity_id: 9,
    entity_name: 'Hawassa Industrial Plant',
    date: '2026-07-27',
    shift_id: 1,
    shift_name: 'Office Day',
    scheduled_start: '08:30',
    scheduled_end: '17:30',
    day_status: 'scheduled',
    first_in_at: null,
    first_in_device: null,
    last_out_at: null,
    last_out_device: null,
    scheduled_minutes: 480,
    worked_minutes: 0,
    late_minutes: 0,
    early_leave_minutes: 0,
    overtime_minutes: 0,
    variance_text: 'Rostered shift scheduled',
    is_locked: false,
    recalculated_at: '2026-07-27 08:30',
    avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=150&auto=format&fit=crop&q=80'
  },
  {
    id: 810231,
    employee_id: 42,
    employee_name: 'Bilen Assefa',
    employee_code: 'EMP 0042',
    employee_role: 'Customer Service Lead',
    org_unit_name: 'Customer Support',
    has_system_account: true,
    entity_id: 3,
    entity_name: 'Haleta Addis Ababa HQ',
    date: '2026-07-27',
    shift_id: 1,
    shift_name: 'Office Day',
    scheduled_start: '08:30',
    scheduled_end: '17:30',
    day_status: 'scheduled',
    first_in_at: null,
    first_in_device: null,
    last_out_at: null,
    last_out_device: null,
    scheduled_minutes: 480,
    worked_minutes: 0,
    late_minutes: 0,
    early_leave_minutes: 0,
    overtime_minutes: 0,
    variance_text: 'Rostered shift scheduled',
    is_locked: false,
    recalculated_at: '2026-07-27 08:30',
    avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=150&auto=format&fit=crop&q=80'
  },
  {
    id: 810232,
    employee_id: 55,
    employee_name: 'Yared Girma',
    employee_code: 'EMP 0055',
    employee_role: 'Dispatch Driver',
    org_unit_name: 'Logistics',
    has_system_account: false,
    entity_id: 7,
    entity_name: 'Bole Commercial Branch',
    date: '2026-07-27',
    shift_id: 3,
    shift_name: 'Retail Evening',
    scheduled_start: '14:30',
    scheduled_end: '22:30',
    day_status: 'scheduled',
    first_in_at: null,
    first_in_device: null,
    last_out_at: null,
    last_out_device: null,
    scheduled_minutes: 480,
    worked_minutes: 0,
    late_minutes: 0,
    early_leave_minutes: 0,
    overtime_minutes: 0,
    variance_text: 'Rostered shift scheduled',
    is_locked: false,
    recalculated_at: '2026-07-27 14:30',
    avatar: 'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?w=150&auto=format&fit=crop&q=80'
  }
]);

export const rawPunchesStore = ref<AttendanceLogRecord[]>([
  { id: 700301, employee_id: 12, employee_name: 'Abebe Kebede', employee_code: 'EMP 0012', employee_role: 'Head of Retail', entity_id: 7, entity_name: 'Bole Commercial', device_code: 'DEV-BOLE-01', device_name: 'Bole Fingerprint', direction: 'out', source: 'device', punched_at: '2026-07-27T11:26:12Z', time_display: '14:26:12', verification_method: 'Biometric Fingerprint', avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80' },
  { id: 700302, employee_id: 14, employee_name: 'Kidst Tesfaye', employee_code: 'EMP 0014', employee_role: 'Senior Cashier', entity_id: 7, entity_name: 'Bole Commercial', device_code: 'DEV-HQ-01', device_name: 'HQ Fingerprint', direction: 'out', source: 'device', punched_at: '2026-07-27T12:02:12Z', time_display: '15:02:12', verification_method: 'Biometric Fingerprint', avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80' },
  { id: 700303, employee_id: 18, employee_name: 'Mihret Abera', employee_code: 'EMP 0018', employee_role: 'Cashier', entity_id: 7, entity_name: 'Bole Commercial', device_code: 'DEV-BOLE-01', device_name: 'Bole Fingerprint', direction: 'out', source: 'device', punched_at: '2026-07-27T12:05:18Z', time_display: '15:05:18', verification_method: 'Biometric Fingerprint', avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80' },
  { id: 700304, employee_id: 22, employee_name: 'Bethlehem Haile', employee_code: 'EMP 0022', employee_role: 'Inventory Controller', entity_id: 7, entity_name: 'Bole Commercial', device_code: 'DEV-BOLE-01', device_name: 'Bole Fingerprint', direction: 'in', source: 'device', punched_at: '2026-07-27T05:58:22Z', time_display: '08:58:22', verification_method: 'Biometric Fingerprint', avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80' },
  { id: 700305, employee_id: 9, employee_name: 'Almaz Mengistu', employee_code: 'EMP 0009', employee_role: 'HR Operations Lead', entity_id: 3, entity_name: 'Haleta Addis Ababa HQ', device_code: 'DEV-HQ-01', device_name: 'HQ Lobby Face Terminal', direction: 'out', source: 'device', punched_at: '2026-07-27T14:35:44Z', time_display: '17:35:44', verification_method: 'Facial Biometric Recognition', avatar: 'https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?w=150&auto=format&fit=crop&q=80' },
  { id: 700306, employee_id: 9, employee_name: 'Almaz Mengistu', employee_code: 'EMP 0009', employee_role: 'HR Operations Lead', entity_id: 3, entity_name: 'Haleta Addis Ababa HQ', device_code: 'DEV-HQ-01', device_name: 'HQ Lobby Face Terminal', direction: 'in', source: 'device', punched_at: '2026-07-27T05:28:10Z', time_display: '08:28:10', verification_method: 'Facial Biometric Recognition', avatar: 'https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?w=150&auto=format&fit=crop&q=80' },
  { id: 700307, employee_id: 18, employee_name: 'Mihret Abera', employee_code: 'EMP 0018', employee_role: 'Cashier', entity_id: 7, entity_name: 'Bole Commercial', device_code: 'DEV-BOLE-01', device_name: 'Bole Fingerprint', direction: 'in', source: 'device', punched_at: '2026-07-27T04:18:40Z', time_display: '07:18:40', verification_method: 'Biometric Fingerprint', avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80' },
  { id: 700308, employee_id: 14, employee_name: 'Kidst Tesfaye', employee_code: 'EMP 0014', employee_role: 'Senior Cashier', entity_id: 7, entity_name: 'Bole Commercial', device_code: 'DEV-BOLE-01', device_name: 'Bole Fingerprint', direction: 'in', source: 'device', punched_at: '2026-07-27T03:55:04Z', time_display: '06:55:04', verification_method: 'Biometric Fingerprint', avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80' },
  { id: 700309, employee_id: 25, employee_name: 'Selamawit Desta', employee_code: 'EMP 0025', employee_role: 'Quality Inspector', entity_id: 9, entity_name: 'Hawassa Industrial Plant', device_code: 'DEV-HW-02', device_name: 'Production Gate Scanner', direction: 'in', source: 'device', punched_at: '2026-07-27T05:31:00Z', time_display: '08:31:00', verification_method: 'Biometric Fingerprint', avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&auto=format&fit=crop&q=80' },
  { id: 700310, employee_id: 31, employee_name: 'Henok Tadesse', employee_code: 'EMP 0031', employee_role: 'Maintenance Tech', entity_id: 9, entity_name: 'Hawassa Industrial Plant', device_code: 'DEV-HW-02', device_name: 'Production Gate Scanner', direction: 'in', source: 'device', punched_at: '2026-07-27T05:45:00Z', time_display: '08:45:00', verification_method: 'Biometric Fingerprint', avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=150&auto=format&fit=crop&q=80' },
  { id: 700311, employee_id: 42, employee_name: 'Bilen Assefa', employee_code: 'EMP 0042', employee_role: 'Customer Service Lead', entity_id: 3, entity_name: 'Haleta Addis Ababa HQ', device_code: 'DEV-HQ-01', device_name: 'HQ Lobby Face Terminal', direction: 'in', source: 'device', punched_at: '2026-07-27T05:25:00Z', time_display: '08:25:00', verification_method: 'Facial Biometric Recognition', avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=150&auto=format&fit=crop&q=80' },
  { id: 700312, employee_id: 55, employee_name: 'Yared Girma', employee_code: 'EMP 0055', employee_role: 'Dispatch Driver', entity_id: 7, entity_name: 'Bole Commercial', device_code: 'DEV-BOLE-01', device_name: 'Bole Fingerprint', direction: 'in', source: 'device', punched_at: '2026-07-27T11:20:00Z', time_display: '14:20:00', verification_method: 'Biometric Fingerprint', avatar: 'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?w=150&auto=format&fit=crop&q=80' }
]);

export const exceptionsStore = ref<AttendanceExceptionRecord[]>([
  { id: 5501, employee_id: 12, employee_name: 'Abebe Kebede', employee_code: 'EMP 0012', employee_role: 'Head of Retail', entity_id: 7, entity_name: 'Bole Commercial Branch', attendance_day_id: 810221, date: '2026-07-27', exception_type: 'late_arrival', exception_state: 'open', scheduled_time: '07:00', actual_time: '07:18 (+18m)', employee_note: 'Unexpected road traffic delay near Megenagna roundabout.', avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80' },
  { id: 5502, employee_id: 8, employee_name: 'Mulugeta Belete', employee_code: 'EMP 0008', employee_role: 'Night Guard Lead', entity_id: 9, entity_name: 'Hawassa Industrial Plant', attendance_day_id: 810228, date: '2026-07-27', exception_type: 'unscheduled_absence', exception_state: 'regularized', scheduled_time: '22:00', actual_time: 'No Punch', employee_note: 'Guard lead did not report for scheduled night roster.', reviewer_name: 'Almaz Mengistu (HR Lead)', reviewed_at: '2026-07-28 07:12', avatar: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=150&auto=format&fit=crop&q=80' },
  { id: 5503, employee_id: 14, employee_name: 'Kidst Tesfaye', employee_code: 'EMP 0014', employee_role: 'Senior Cashier', entity_id: 7, entity_name: 'Bole Commercial Branch', attendance_day_id: 810222, date: '2026-07-27', exception_type: 'early_departure', exception_state: 'justified', scheduled_time: '15:00', actual_time: '14:35 (-25m)', employee_note: 'Medical permission approved by shift supervisor.', reviewer_name: 'Almaz Mengistu (HR Lead)', reviewed_at: '2026-07-27 16:00', avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80' },
  { id: 5504, employee_id: 22, employee_name: 'Bethlehem Haile', employee_code: 'EMP 0022', employee_role: 'Inventory Controller', entity_id: 7, entity_name: 'Bole Commercial Branch', attendance_day_id: 810224, date: '2026-07-27', exception_type: 'device_mismatch', exception_state: 'open', scheduled_time: '09:00', actual_time: 'Device Key Mismatch', employee_note: 'Manual key entry logged by shift manager.', avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80' },
  { id: 5505, employee_id: 31, employee_name: 'Henok Tadesse', employee_code: 'EMP 0031', employee_role: 'Maintenance Tech', entity_id: 9, entity_name: 'Hawassa Industrial Plant', attendance_day_id: 810230, date: '2026-07-27', exception_type: 'late_arrival', exception_state: 'open', scheduled_time: '08:30', actual_time: '08:45 (+15m)', employee_note: 'Heavy transport shuttle delay.', submitted_by_hr: true, avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=150&auto=format&fit=crop&q=80' }
]);

// ─── Lookup & Status Formatters ──────────────────────────────────────────────
export function formatStatusLabel(status: AttendanceDayStatus): string {
  switch (status) {
    case 'on_duty':
      return 'On Duty';
    case 'present':
      return 'Present';
    case 'late':
      return 'Late';
    case 'absent':
      return 'Absent';
    case 'early_leave':
      return 'Early Leave';
    case 'half_day':
      return 'Half Day';
    case 'on_leave':
      return 'On Leave';
    case 'scheduled':
      return 'Scheduled';
    case 'holiday':
      return 'Holiday';
    case 'weekend':
      return 'Weekend';
    default:
      return String(status).replace(/_/g, ' ');
  }
}

export function getDayStatusBadgeColor(status: string): BadgeColor {
  switch (status) {
    case 'present':
      return 'success';
    case 'on_duty':
      return 'primary';
    case 'late':
    case 'early_leave':
    case 'half_day':
      return 'warning';
    case 'absent':
      return 'error';
    case 'on_leave':
      return 'blue';
    case 'holiday':
      return 'purple';
    case 'scheduled':
    case 'weekend':
    default:
      return 'gray';
  }
}

export function getExceptionTypeColor(type: string): BadgeColor {
  switch (type) {
    case 'missed_punch':
    case 'late_arrival':
      return 'warning';
    case 'early_departure':
      return 'primary';
    case 'unscheduled_absence':
      return 'error';
    case 'device_mismatch':
      return 'purple';
    default:
      return 'blue';
  }
}

export function formatExceptionType(type: string): string {
  if (type === 'unscheduled_absence') return 'Absence';
  if (type === 'late_arrival') return 'Late Arrival';
  if (type === 'early_departure') return 'Early Departure';
  if (type === 'missed_punch') return 'Missed Punch';
  if (type === 'device_mismatch') return 'Device Mismatch';
  return type.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase());
}

export function getExceptionStateColor(state: AttendanceExceptionState): BadgeColor {
  switch (state) {
    case 'regularized':
      return 'success';
    case 'justified':
      return 'primary';
    case 'rejected':
      return 'error';
    case 'open':
    default:
      return 'warning';
  }
}

export function formatExceptionState(state: AttendanceExceptionState): string {
  switch (state) {
    case 'open':
      return 'Open';
    case 'justified':
      return 'Justified';
    case 'regularized':
      return 'Regularized';
    case 'rejected':
      return 'Rejected';
    default:
      return state;
  }
}

// ─── Query & Mutation Helpers ────────────────────────────────────────────────
export function getAttendanceDayById(id: number): AttendanceDayRecord | undefined {
  return attendanceDaysStore.value.find((d) => d.id === id);
}

export function getPunchesForDay(day: AttendanceDayRecord): AttendanceLogRecord[] {
  return rawPunchesStore.value.filter(
    (p) => p.employee_id === day.employee_id && p.punched_at.startsWith(day.date)
  );
}

export function getExceptionsForDay(dayId: number): AttendanceExceptionRecord[] {
  return exceptionsStore.value.filter((e) => e.attendance_day_id === dayId);
}

export interface CreateAttendanceExceptionInput {
  day: AttendanceDayRecord;
  exception_type: AttendanceExceptionType;
  requested_in?: string;
  requested_out?: string;
  employee_note: string;
}

export function createAttendanceException(
  input: CreateAttendanceExceptionInput
): AttendanceExceptionRecord {
  const { day, exception_type, requested_in, requested_out, employee_note } = input;
  const nextId =
    exceptionsStore.value.reduce((maxId, item) => Math.max(maxId, item.id), 5500) + 1;

  const actualSummary = day.first_in_at
    ? day.late_minutes > 0
      ? `${day.first_in_at} (+${day.late_minutes}m)`
      : day.first_in_at
    : 'No Punch';

  const record: AttendanceExceptionRecord = {
    id: nextId,
    employee_id: day.employee_id,
    employee_name: day.employee_name,
    employee_code: day.employee_code,
    employee_role: day.employee_role,
    entity_id: day.entity_id,
    entity_name: day.entity_name,
    attendance_day_id: day.id,
    date: day.date,
    exception_type,
    exception_state: 'open',
    scheduled_time: day.scheduled_start,
    actual_time: actualSummary,
    employee_note: employee_note.trim(),
    requested_in: requested_in?.trim() || undefined,
    requested_out: requested_out?.trim() || undefined,
    submitted_by_hr: !day.has_system_account,
    avatar: day.avatar
  };

  exceptionsStore.value.unshift(record);
  return record;
}

export function resolveAttendanceException(
  exceptionId: number,
  state: 'justified' | 'regularized' | 'rejected',
  options?: {
    requested_in?: string;
    requested_out?: string;
    reviewer_note?: string;
    reviewer_name?: string;
  }
): AttendanceExceptionRecord | null {
  const ex = exceptionsStore.value.find((item) => item.id === exceptionId);
  if (!ex) return null;

  ex.exception_state = state;
  ex.resolution_note = options?.reviewer_note?.trim() || '';
  ex.reviewer_name = options?.reviewer_name || 'Almaz Mengistu (HR Lead)';
  ex.reviewed_at = new Date().toISOString().slice(0, 16).replace('T', ' ');

  if (state === 'regularized') {
    const day = attendanceDaysStore.value.find((d) => d.id === ex.attendance_day_id);
    if (day) {
      day.day_status = 'present';
      day.late_minutes = 0;
      day.variance_text = 'Regularized by Supervisor';
      if (options?.requested_in) {
        day.first_in_at = options.requested_in;
      }
      if (options?.requested_out) {
        day.last_out_at = options.requested_out;
      }
    }
  }

  return ex;
}
