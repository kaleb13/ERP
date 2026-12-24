import { ref } from 'vue';
import { frameworksStore } from './d1/pmsFrameworkData';
import { todayIso, formatDisplayDate } from '../../utils/dateFormat';
import type { BadgeColor } from '../../components/common/ui/BaseBadge.vue';
import {
  pmsOrgUnitsCatalog,
  pmsTeamsCatalog,
  pmsEmployeesCatalog,
  getEmployeeRefById,
  getOrgUnitRefById
} from './scorecardData';
import { pmsEntitiesCatalog, getEntityById } from './performancePeriodData';

// ═════════════════════════════════════════════════════════════════════════════
// HR SECTION 14.5 — PERFORMANCE TEAMS (`PerformanceTeam` [DIST] & `PerformanceTeamMember` [LINE])
// Authoritative SQL: PMS/Designer 2 - hr_pms-v9.sql (lines 173, 286, 538–582)
// ═════════════════════════════════════════════════════════════════════════════

export type PerformanceTeamType =
  | 'change_army_1to5'
  | 'squad'
  | 'shift_crew'
  | 'quality_circle'
  | 'project_team'
  | 'other';

export type PerformanceTeamRole = 'leader' | 'member' | 'secretary';

export interface PerformanceTeamLogEntry {
  id: number;
  category: 'roster' | 'lifecycle';
  actor: string;
  action: string;
  changed_at: string;
}

export interface PerformanceTeamRecord {
  id: number;
  code: string;
  name: string;
  entity_id: number;
  organization_unit_id: number;
  team_type: PerformanceTeamType;
  start_date: string;
  end_date: string | null;
  state: 'active' | 'inactive';
  logs: PerformanceTeamLogEntry[];
}

export interface PerformanceTeamMemberRecord {
  id: number;
  entity_id: number;
  performance_team_id: number;
  employee_id: number;
  role: PerformanceTeamRole;
  start_date: string;
  end_date: string | null;
  state: 'active' | 'inactive';
}

export const performanceTeamTypeOptions: Array<{ value: PerformanceTeamType; label: string }> = [
  { value: 'change_army_1to5', label: '1-to-5 Peer Team' },
  { value: 'squad', label: 'Delivery Squad' },
  { value: 'shift_crew', label: 'Shift Crew' },
  { value: 'quality_circle', label: 'Quality Circle' },
  { value: 'project_team', label: 'Project Team' },
  { value: 'other', label: 'General Team' }
];

export const performanceTeamRoleOptions: Array<{ value: PerformanceTeamRole; label: string }> = [
  { value: 'leader', label: 'Leader' },
  { value: 'secretary', label: 'Secretary' },
  { value: 'member', label: 'Member' }
];

export function getTeamTypeLabel(type: PerformanceTeamType): string {
  switch (type) {
    case 'change_army_1to5':
      return '1-to-5 Peer Team';
    case 'squad':
      return 'Delivery Squad';
    case 'shift_crew':
      return 'Shift Crew';
    case 'quality_circle':
      return 'Quality Circle';
    case 'project_team':
      return 'Project Team';
    case 'other':
      return 'General Team';
  }
}

export function getTeamTypeBadgeColor(type: PerformanceTeamType): BadgeColor {
  switch (type) {
    case 'change_army_1to5':
      return 'primary';
    case 'squad':
      return 'indigo';
    case 'shift_crew':
      return 'blue';
    case 'quality_circle':
      return 'purple';
    case 'project_team':
      return 'warning';
    case 'other':
      return 'blue';
  }
}

export function getTeamRoleLabel(role: PerformanceTeamRole): string {
  switch (role) {
    case 'leader':
      return 'Leader';
    case 'secretary':
      return 'Secretary';
    case 'member':
      return 'Member';
  }
}

export function getTeamRoleBadgeColor(role: PerformanceTeamRole): BadgeColor {
  switch (role) {
    case 'leader':
      return 'primary';
    case 'secretary':
      return 'indigo';
    case 'member':
      return 'blue';
  }
}

export const performanceTeamsStore = ref<PerformanceTeamRecord[]>([
  {
    id: 1,
    code: 'TEAM-LIC-01',
    name: 'Licensing Team 1',
    entity_id: 20,
    organization_unit_id: 51,
    team_type: 'change_army_1to5',
    start_date: '2026-07-08',
    end_date: null,
    state: 'active',
    logs: [
      {
        id: 102,
        category: 'roster',
        actor: 'Tigist Alemu',
        action: 'assigned Dawit Teshome as 1-to-5 team leader for Licensing Team 1.',
        changed_at: '2026-07-08'
      },
      {
        id: 101,
        category: 'lifecycle',
        actor: 'Girma Bekele',
        action: 'established standing peer team Licensing Team 1 under Licensing Directorate.',
        changed_at: '2026-07-08'
      }
    ]
  },
  {
    id: 2,
    code: 'TEAM-INS-01',
    name: 'Inspection Team 1',
    entity_id: 20,
    organization_unit_id: 52,
    team_type: 'change_army_1to5',
    start_date: '2026-07-08',
    end_date: null,
    state: 'active',
    logs: [
      {
        id: 201,
        category: 'lifecycle',
        actor: 'Yonas Tadesse',
        action: 'activated Inspection Team 1 for weekly field quality ratings.',
        changed_at: '2026-07-08'
      }
    ]
  },
  {
    id: 3,
    code: 'SQ-PAY',
    name: 'Payroll Squad',
    entity_id: 3,
    organization_unit_id: 6,
    team_type: 'squad',
    start_date: '2026-01-01',
    end_date: null,
    state: 'active',
    logs: [
      {
        id: 302,
        category: 'roster',
        actor: 'Marta Tadesse',
        action: 'confirmed Rahel Desta as squad leader and Marta Tadesse as secretary.',
        changed_at: '2026-01-04'
      },
      {
        id: 301,
        category: 'lifecycle',
        actor: 'Marta Tadesse',
        action: 'chartered Payroll Squad under Finance Department.',
        changed_at: '2026-01-01'
      }
    ]
  },
  {
    id: 4,
    code: 'TEAM-LIC-02',
    name: 'Licensing Team 2',
    entity_id: 20,
    organization_unit_id: 51,
    team_type: 'change_army_1to5',
    start_date: '2026-07-08',
    end_date: null,
    state: 'active',
    logs: [
      {
        id: 401,
        category: 'lifecycle',
        actor: 'Tigist Alemu',
        action: 'opened Licensing Team 2 for commercial renewal desk coverage.',
        changed_at: '2026-07-08'
      }
    ]
  },
  {
    id: 5,
    code: 'CREW-BOLE-A',
    name: 'Bole Store Crew',
    entity_id: 7,
    organization_unit_id: 8,
    team_type: 'shift_crew',
    start_date: '2026-07-08',
    end_date: null,
    state: 'active',
    logs: [
      {
        id: 501,
        category: 'lifecycle',
        actor: 'Rahel Desta',
        action: 'registered Bole Store Crew for morning branch shift handoffs.',
        changed_at: '2026-07-08'
      }
    ]
  },
  {
    id: 6,
    code: 'QC-WASH-01',
    name: 'WASH Quality Circle',
    entity_id: 30,
    organization_unit_id: 61,
    team_type: 'quality_circle',
    start_date: '2026-01-01',
    end_date: '2026-06-30',
    state: 'inactive',
    logs: [
      {
        id: 602,
        category: 'lifecycle',
        actor: 'Samuel Getachew',
        action: 'closed WASH Quality Circle after H1 programme review cycle.',
        changed_at: '2026-06-30'
      },
      {
        id: 601,
        category: 'lifecycle',
        actor: 'Samuel Getachew',
        action: 'launched WASH Quality Circle under WASH Directorate.',
        changed_at: '2026-01-01'
      }
    ]
  }
]);

export const performanceTeamMembersStore = ref<PerformanceTeamMemberRecord[]>([
  {
    id: 1,
    entity_id: 20,
    performance_team_id: 1,
    employee_id: 203,
    role: 'leader',
    start_date: '2026-07-08',
    end_date: null,
    state: 'active'
  },
  {
    id: 2,
    entity_id: 20,
    performance_team_id: 1,
    employee_id: 204,
    role: 'member',
    start_date: '2026-07-08',
    end_date: null,
    state: 'active'
  },
  {
    id: 3,
    entity_id: 20,
    performance_team_id: 1,
    employee_id: 205,
    role: 'member',
    start_date: '2026-07-08',
    end_date: null,
    state: 'active'
  },
  {
    id: 4,
    entity_id: 20,
    performance_team_id: 1,
    employee_id: 206,
    role: 'member',
    start_date: '2026-07-08',
    end_date: null,
    state: 'active'
  },
  {
    id: 5,
    entity_id: 20,
    performance_team_id: 2,
    employee_id: 207,
    role: 'leader',
    start_date: '2026-07-08',
    end_date: null,
    state: 'active'
  },
  {
    id: 6,
    entity_id: 3,
    performance_team_id: 3,
    employee_id: 22,
    role: 'leader',
    start_date: '2026-01-01',
    end_date: null,
    state: 'active'
  },
  {
    id: 7,
    entity_id: 3,
    performance_team_id: 3,
    employee_id: 44,
    role: 'secretary',
    start_date: '2026-01-01',
    end_date: null,
    state: 'active'
  },
  {
    id: 8,
    entity_id: 20,
    performance_team_id: 4,
    employee_id: 202,
    role: 'leader',
    start_date: '2026-07-08',
    end_date: null,
    state: 'active'
  },
  {
    id: 9,
    entity_id: 30,
    performance_team_id: 6,
    employee_id: 301,
    role: 'member',
    start_date: '2026-01-01',
    end_date: '2026-06-30',
    state: 'inactive'
  }
]);

export function syncPmsTeamsCatalog() {
  const activeRefs = performanceTeamsStore.value
    .filter((t) => t.state === 'active')
    .map((t) => ({
      id: t.id,
      entity_id: t.entity_id,
      organization_unit_id: t.organization_unit_id,
      code: t.code,
      name: t.name
    }));
  pmsTeamsCatalog.splice(0, pmsTeamsCatalog.length, ...activeRefs);
}

syncPmsTeamsCatalog();

export function getTeamMembers(teamId: number): PerformanceTeamMemberRecord[] {
  return performanceTeamMembersStore.value.filter((m) => m.performance_team_id === teamId);
}

/** `end_date` is the day a member leaves, so a future date still counts as a current member. */
export function isCurrentTenure(endDate: string | null | undefined): boolean {
  return !endDate || endDate > todayIso();
}

export function getActiveTeamMembers(teamId: number): PerformanceTeamMemberRecord[] {
  return performanceTeamMembersStore.value.filter(
    (m) => m.performance_team_id === teamId && m.state === 'active' && isCurrentTenure(m.end_date)
  );
}

/** Team size limits come from the framework that runs team review with this team type. */
export function getTeamSizeLimits(
  entityId: number,
  teamType: PerformanceTeamType | ''
): { min: number | null; max: number | null; source: string } | null {
  if (!teamType) return null;
  const matches = frameworksStore.filter(
    (f) =>
      f.state === 1 &&
      f.uses_team_review &&
      f.team_type_lookup_value_id === teamType &&
      f.publication_state_lookup_value_id === 'published' &&
      (f.entity_id === null || f.entity_id === String(entityId))
  );
  // The entity's own framework wins over a platform seed.
  const framework = matches.find((f) => f.entity_id !== null) ?? matches[0];
  if (!framework || (framework.team_min_members === null && framework.team_max_members === null)) {
    return null;
  }
  return {
    min: framework.team_min_members,
    max: framework.team_max_members,
    source: framework.name
  };
}

export function formatTeamSizeRange(limits: { min: number | null; max: number | null }): string {
  if (limits.min !== null && limits.max !== null) return `${limits.min}–${limits.max}`;
  return limits.min !== null ? `${limits.min} or more` : `up to ${limits.max}`;
}

export function describeTeamSizeIssue(
  entityId: number,
  teamType: PerformanceTeamType | '',
  count: number
): string {
  const limits = getTeamSizeLimits(entityId, teamType);
  if (!limits || count === 0) return '';
  const below = limits.min !== null && count < limits.min;
  const above = limits.max !== null && count > limits.max;
  if (!below && !above) return '';
  return `${limits.source} expects ${formatTeamSizeRange(limits)} members, leader included. This team has ${count}.`;
}

/**
 * Activate or deactivate a team. Activating a closed team reopens it (clears the end date);
 * it is refused when a current member already belongs to another team of the same type.
 */
export function setTeamState(
  team: PerformanceTeamRecord,
  next: 'active' | 'inactive'
): { ok: boolean; message: string } {
  if (next === 'inactive') {
    team.state = 'inactive';
    logTeamLifecycle(team, `deactivated ${team.name}.`);
    syncPmsTeamsCatalog();
    return { ok: true, message: `${team.code} marked Inactive.` };
  }
  for (const member of getActiveTeamMembers(team.id)) {
    const other = findConflictingCurrentTeam(member.employee_id, team.team_type, team.id);
    if (other) {
      const name = getEmployeeRefById(member.employee_id)?.name ?? 'A member';
      return { ok: false, message: `${name} is already in ${other.name}. End that membership first.` };
    }
  }
  const reopened = !isCurrentTenure(team.end_date);
  if (reopened) team.end_date = null;
  team.state = 'active';
  logTeamLifecycle(team, `${reopened ? 'reopened' : 'activated'} ${team.name}.`);
  syncPmsTeamsCatalog();
  return {
    ok: true,
    message: reopened ? `${team.code} reopened. Add its members to continue.` : `${team.code} marked Active.`
  };
}

function logTeamLifecycle(team: PerformanceTeamRecord, action: string) {
  team.logs.unshift({
    id: Date.now(),
    category: 'lifecycle',
    actor: 'HR Coordinator',
    action,
    changed_at: todayIso()
  });
}

export function describeReopen(team: PerformanceTeamRecord): string {
  return isCurrentTenure(team.end_date)
    ? 'Enabled for planning and review'
    : `Reopens the team and clears its end date (${formatDisplayDate(team.end_date as string)}). Past members are not restored.`;
}

export function getTeamLeader(teamId: number): PerformanceTeamMemberRecord | undefined {
  const current = getActiveTeamMembers(teamId).find((m) => m.role === 'leader');
  if (current) return current;
  // A running team whose leader has left has no leader; a closed team still shows its last one.
  const team = performanceTeamsStore.value.find((t) => t.id === teamId);
  return team?.state === 'active'
    ? undefined
    : getTeamMembers(teamId).find((m) => m.role === 'leader');
}

/**
 * SQL rule: "an employee has one current team per team type; the service checks it"
 */
export function findConflictingCurrentTeam(
  employeeId: number,
  teamType: PerformanceTeamType,
  excludeTeamId?: number
): PerformanceTeamRecord | null {
  if (!employeeId || !teamType) return null;
  const activeTeamsById = new Map(
    performanceTeamsStore.value
      .filter((t) => t.state === 'active' && t.team_type === teamType && t.id !== excludeTeamId)
      .map((t) => [t.id, t])
  );
  for (const m of performanceTeamMembersStore.value) {
    if (
      m.employee_id === employeeId &&
      m.state === 'active' &&
      isCurrentTenure(m.end_date) &&
      activeTeamsById.has(m.performance_team_id)
    ) {
      return activeTeamsById.get(m.performance_team_id) ?? null;
    }
  }
  return null;
}

/** Current memberships that block joining another team of this type. */
export function findMembershipsToMove(
  employeeId: number,
  teamType: PerformanceTeamType | '',
  targetTeamId?: number
): Array<{ team: PerformanceTeamRecord; member: PerformanceTeamMemberRecord }> {
  if (!employeeId || !teamType) return [];
  return performanceTeamsStore.value
    .filter((t) => t.state === 'active' && t.team_type === teamType && t.id !== targetTeamId)
    .flatMap((team) =>
      getActiveTeamMembers(team.id)
        .filter((member) => member.employee_id === employeeId)
        .map((member) => ({ team, member }))
    );
}

/** Ends the old membership on the day the new one starts, and records it on that team. */
export function endMembershipForMove(
  team: PerformanceTeamRecord,
  member: PerformanceTeamMemberRecord,
  date: string,
  destination: string
) {
  member.end_date = date;
  member.state = isCurrentTenure(date) ? 'active' : 'inactive';
  const name = getEmployeeRefById(member.employee_id)?.name ?? 'employee';
  team.logs.unshift({
    id: Date.now() + member.id,
    category: 'roster',
    actor: 'HR Coordinator',
    action: `moved ${name} to ${destination}.`,
    changed_at: todayIso()
  });
}

export function generatePerformanceTeamCode(
  entityId: number,
  unitId: number,
  teamType: PerformanceTeamType
): string {
  const unit = getOrgUnitRefById(unitId);
  const ent = getEntityById(entityId);
  const unitShort = unit ? unit.code.replace(/^OU-/, '') : ent?.code ?? 'PMS';
  const typePrefix =
    teamType === 'squad'
      ? 'SQ'
      : teamType === 'shift_crew'
        ? 'CREW'
        : teamType === 'quality_circle'
          ? 'QC'
          : teamType === 'project_team'
            ? 'PRJ'
            : 'TEAM';
  const base = `${typePrefix}-${unitShort}`;
  // Highest number in use + 1: counting teams would repeat a code after a delete.
  const highest = performanceTeamsStore.value
    .filter((t) => t.code.startsWith(`${base}-`))
    .reduce((max, t) => Math.max(max, Number(t.code.slice(base.length + 1)) || 0), 0);
  return `${base}-${String(highest + 1).padStart(2, '0')}`;
}

export function nextPerformanceTeamId(): number {
  return performanceTeamsStore.value.reduce((max, t) => Math.max(max, t.id), 0) + 1;
}

export function nextPerformanceTeamMemberId(): number {
  return performanceTeamMembersStore.value.reduce((max, m) => Math.max(max, m.id), 0) + 1;
}

export {
  pmsEntitiesCatalog,
  pmsOrgUnitsCatalog,
  pmsEmployeesCatalog,
  getEntityById,
  getOrgUnitRefById,
  getEmployeeRefById
};
