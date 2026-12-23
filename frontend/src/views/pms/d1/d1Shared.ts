import type { BadgeColor } from '../../../components/common/ui/BaseBadge.vue';
import { pmsEntitiesCatalog } from '../performancePeriodData';

export { pmsEntitiesCatalog };

// ═════════════════════════════════════════════════════════════════════════════
// DESIGNER 1 (ENDRIS MUSSA) — SHARED REFERENCE CATALOGS & HELPERS
// Source: PMS/Designer 1 - hr_pms-v9.sql (Haleta Group, Federal Trade Bureau,
// Lisan Relief example tenants).
// ═════════════════════════════════════════════════════════════════════════════

export interface D1EmployeeRef {
  id: number;
  name: string;
  role: string;
  entity_id: number;
  unit_id: number;
}

export interface D1UnitRef {
  id: number;
  code: string;
  name: string;
  entity_id: number;
}

export interface D1CommitteeRef {
  id: number;
  code: string;
  name: string;
  entity_id: number;
}

export interface D1PositionRef {
  id: number;
  code: string;
  name: string;
  entity_id: number;
}

export type LookupShareStatus = 'PENDING' | 'ACCEPT_FOR_ALL' | 'ACCEPT_FOR_THIS' | 'REJECT';

export const d1EmployeesCatalog: D1EmployeeRef[] = [
  { id: 7, name: 'Dawit Bekele', role: 'Group Executive', entity_id: 3, unit_id: 1 },
  { id: 14, name: 'Hanna Girma', role: 'HR Director', entity_id: 3, unit_id: 1 },
  { id: 22, name: 'Abel Tadesse', role: 'Strategy Officer', entity_id: 3, unit_id: 2 },
  { id: 31, name: 'Selamawit Alemu', role: 'Finance Manager', entity_id: 3, unit_id: 2 },
  { id: 44, name: 'Yonas Kebede', role: 'Retail Lead', entity_id: 7, unit_id: 8 },
  { id: 201, name: 'Ato Dereje Hailu', role: 'Bureau Head', entity_id: 20, unit_id: 53 },
  { id: 202, name: 'W/ro Tigist Mekonnen', role: 'Licensing Leader', entity_id: 20, unit_id: 51 },
  { id: 203, name: 'Biruk Teshome', role: 'Senior Expert', entity_id: 20, unit_id: 51 },
  { id: 204, name: 'Meron Assefa', role: 'Licensing Expert', entity_id: 20, unit_id: 51 },
  { id: 207, name: 'Getachew Wolde', role: 'Inspection Leader', entity_id: 20, unit_id: 52 },
  { id: 301, name: 'Dr. Sara Yohannes', role: 'Country Director', entity_id: 30, unit_id: 61 },
  { id: 302, name: 'Elias Fikadu', role: 'Programme Manager', entity_id: 30, unit_id: 61 },
  { id: 303, name: 'Rahel Getahun', role: 'M&E Officer', entity_id: 30, unit_id: 61 }
];

export const d1UnitsCatalog: D1UnitRef[] = [
  { id: 1, code: 'HLG-HR', name: 'Human Resources', entity_id: 3 },
  { id: 2, code: 'HLG-FIN', name: 'Finance Division', entity_id: 3 },
  { id: 6, code: 'HLG-PAY', name: 'Payroll Unit', entity_id: 3 },
  { id: 8, code: 'HLG-ER', name: 'East Region', entity_id: 7 },
  { id: 51, code: 'FTB-LIC', name: 'Licensing Process', entity_id: 20 },
  { id: 52, code: 'FTB-INS', name: 'Inspection Process', entity_id: 20 },
  { id: 53, code: 'FTB-PC', name: 'Plan & Change Unit', entity_id: 20 },
  { id: 61, code: 'LSN-PRG', name: 'Programmes Unit', entity_id: 30 }
];

export const d1CommitteesCatalog: D1CommitteeRef[] = [
  { id: 2, code: 'HLG-GRV', name: 'Grievance Committee', entity_id: 3 },
  { id: 6, code: 'HLG-EXC', name: 'Executive Committee', entity_id: 3 },
  { id: 21, code: 'FTB-MGT', name: 'Management Committee', entity_id: 20 },
  { id: 22, code: 'FTB-CAS', name: 'Goal Cascading Committee', entity_id: 20 },
  { id: 23, code: 'FTB-DRF', name: 'Plan Drafting Committee', entity_id: 20 },
  { id: 24, code: 'FTB-EVL', name: 'Licensing Eval Committee', entity_id: 20 },
  { id: 31, code: 'LSN-SMT', name: 'Senior Mgmt Team', entity_id: 30 }
];

export const d1PositionsCatalog: D1PositionRef[] = [
  { id: 71, code: 'CTO', name: 'Chief Technology Officer', entity_id: 3 },
  { id: 72, code: 'COO', name: 'Chief Operating Officer', entity_id: 3 },
  { id: 73, code: 'CISO', name: 'Chief Security Officer', entity_id: 3 },
  { id: 81, code: 'PM-SM', name: 'Project Manager', entity_id: 3 },
  { id: 82, code: 'BA-PO', name: 'Business Analyst', entity_id: 3 }
];

export const lookupShareStatusOptions: Array<{ value: LookupShareStatus; label: string }> = [
  { value: 'PENDING', label: 'Pending' },
  { value: 'ACCEPT_FOR_ALL', label: 'Accept for All' },
  { value: 'ACCEPT_FOR_THIS', label: 'Accept for This' },
  { value: 'REJECT', label: 'Reject' }
];

export const stateFilterOptions = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' }
];

export function getD1EntityName(entityId: number | null | undefined): string {
  if (entityId === null || entityId === undefined) return 'Platform Seed';
  return pmsEntitiesCatalog.find((e) => e.id === entityId)?.name || `Entity #${entityId}`;
}

export function getD1EntityOptions() {
  return pmsEntitiesCatalog.map((e) => ({
    value: String(e.id),
    label: e.name,
    code: e.code,
    parent_id: e.parent_id ?? null,
    type: e.type ?? 'entity'
  }));
}

export function getD1EmployeeName(employeeId: number | null | undefined): string {
  if (!employeeId) return '—';
  return d1EmployeesCatalog.find((e) => e.id === employeeId)?.name || `Employee #${employeeId}`;
}

export function getD1UnitName(unitId: number | null | undefined): string {
  if (!unitId) return '—';
  return d1UnitsCatalog.find((u) => u.id === unitId)?.name || `Unit #${unitId}`;
}

export function getD1CommitteeName(committeeId: number | null | undefined): string {
  if (!committeeId) return '—';
  return d1CommitteesCatalog.find((c) => c.id === committeeId)?.name || `Committee #${committeeId}`;
}

export function getD1PositionName(positionId: number | null | undefined): string {
  if (!positionId) return '—';
  return d1PositionsCatalog.find((p) => p.id === positionId)?.name || `Position #${positionId}`;
}

export function getShareStatusLabel(status: LookupShareStatus): string {
  return lookupShareStatusOptions.find((o) => o.value === status)?.label || status;
}

export function getShareStatusColor(status: LookupShareStatus): BadgeColor {
  if (status === 'ACCEPT_FOR_ALL') return 'success';
  if (status === 'ACCEPT_FOR_THIS') return 'blue';
  if (status === 'PENDING') return 'warning';
  return 'error';
}

export function humanizeCode(value: string | null | undefined): string {
  if (!value) return '—';
  return value
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function nextNumericId(items: Array<{ id: number }>): number {
  return items.length ? Math.max(...items.map((item) => item.id)) + 1 : 1;
}
