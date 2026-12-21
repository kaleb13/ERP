import { ref } from 'vue';
import {
  pmsOrgUnitsCatalog,
  pmsTeamsCatalog,
  pmsEmployeesCatalog,
  scorecardObjectivesStore,
  getEmployeeRefById,
  getOrgUnitRefById,
  getPeriodRefById
} from './scorecardData';
import { getEntityById, performancePeriodsStore } from './performancePeriodData';
import type { BadgeColor } from '../../components/common/ui/BaseBadge.vue';

export type FeedbackAudienceType =
  | 'employee'
  | 'direct_reports'
  | 'performance_team'
  | 'organization_unit';

export type FeedbackType = 'praise' | 'coaching' | 'corrective' | 'request';

export type FeedbackReadStatus = 'all_read' | 'pending' | 'unread';

export interface PerformanceFeedbackRecord {
  id: number;
  entity_id: number;
  performance_period_id: number;
  audience: FeedbackAudienceType;
  to_employee_id: number | null;
  to_performance_team_id: number | null;
  to_organization_unit_id: number | null;
  subject: string | null;
  from_employee_id: number;
  feedback_type: FeedbackType;
  scorecard_objective_id: number | null;
  message: string;
  is_private: boolean;
  occurred_at: string;
  state: 'active' | 'inactive';
}

export interface PerformanceFeedbackRecipientRecord {
  id: number;
  entity_id: number;
  performance_feedback_id: number;
  employee_id: number;
  read_at: string | null;
  state: 'active' | 'inactive';
}

export const feedbackTypeOptions = [
  { value: 'praise', label: 'Praise' },
  { value: 'coaching', label: 'Coaching' },
  { value: 'corrective', label: 'Corrective' },
  { value: 'request', label: 'Request' }
];

export const feedbackAudienceOptions = [
  { value: 'employee', label: 'Employee' },
  { value: 'direct_reports', label: 'Direct Reports' },
  { value: 'performance_team', label: 'Performance Team' },
  { value: 'organization_unit', label: 'Organization Unit' }
];

export const feedbackVisibilityOptions = [
  { value: 'public', label: 'Shared' },
  { value: 'private', label: 'Private' }
];

export const feedbackReadStatusOptions = [
  { value: 'all_read', label: 'All Read' },
  { value: 'pending', label: 'Pending Read' },
  { value: 'unread', label: 'Unread' }
];

export function formatFeedbackTypeLabel(type: FeedbackType): string {
  switch (type) {
    case 'praise':
      return 'Praise';
    case 'coaching':
      return 'Coaching';
    case 'corrective':
      return 'Corrective';
    case 'request':
      return 'Request';
  }
}

export function getFeedbackTypeBadgeColor(type: FeedbackType): BadgeColor {
  switch (type) {
    case 'praise':
      return 'success';
    case 'coaching':
      return 'blue';
    case 'corrective':
      return 'warning';
    case 'request':
      return 'indigo';
  }
}

export function formatAudienceLabel(audience: FeedbackAudienceType): string {
  switch (audience) {
    case 'employee':
      return 'Employee';
    case 'direct_reports':
      return 'Direct Reports';
    case 'performance_team':
      return 'Performance Team';
    case 'organization_unit':
      return 'Organization Unit';
  }
}

export function getAudienceBadgeColor(audience: FeedbackAudienceType): BadgeColor {
  switch (audience) {
    case 'employee':
      return 'primary';
    case 'direct_reports':
      return 'purple';
    case 'performance_team':
      return 'indigo';
    case 'organization_unit':
      return 'blue';
  }
}

export function getTeamRefById(teamId: number | null | undefined) {
  if (!teamId) return undefined;
  return pmsTeamsCatalog.find((t) => t.id === teamId);
}

export function getObjectiveRefById(objectiveId: number | null | undefined) {
  if (!objectiveId) return undefined;
  return scorecardObjectivesStore.value.find((o) => o.id === objectiveId);
}

export function resolveAudienceTargetLabel(record: Pick<
  PerformanceFeedbackRecord,
  'audience' | 'to_employee_id' | 'to_performance_team_id' | 'to_organization_unit_id' | 'from_employee_id'
>): string {
  if (record.audience === 'employee') {
    const emp = getEmployeeRefById(record.to_employee_id);
    return emp ? emp.name : 'Unassigned Employee';
  }
  if (record.audience === 'performance_team') {
    const team = getTeamRefById(record.to_performance_team_id);
    return team ? team.name : 'Unassigned Team';
  }
  if (record.audience === 'organization_unit') {
    const ou = getOrgUnitRefById(record.to_organization_unit_id);
    return ou ? ou.name : 'Unassigned Unit';
  }
  const sender = getEmployeeRefById(record.from_employee_id);
  return sender ? `${sender.name}'s Reports` : 'Direct Reports';
}

export function expandAudienceEmployeeIds(params: {
  entity_id: number | null;
  audience: FeedbackAudienceType | '';
  to_employee_id: number | null;
  to_performance_team_id: number | null;
  to_organization_unit_id: number | null;
  from_employee_id: number | null;
}): number[] {
  const {
    entity_id,
    audience,
    to_employee_id,
    to_performance_team_id,
    to_organization_unit_id,
    from_employee_id
  } = params;

  if (audience === 'employee') {
    return to_employee_id ? [to_employee_id] : [];
  }

  if (audience === 'performance_team') {
    const team = getTeamRefById(to_performance_team_id);
    if (!team) return [];
    return pmsEmployeesCatalog
      .filter((e) => e.organization_unit_id === team.organization_unit_id && (!entity_id || e.entity_id === entity_id))
      .map((e) => e.id);
  }

  if (audience === 'organization_unit') {
    if (!to_organization_unit_id) return [];
    return pmsEmployeesCatalog
      .filter((e) => e.organization_unit_id === to_organization_unit_id && (!entity_id || e.entity_id === entity_id))
      .map((e) => e.id);
  }

  if (audience === 'direct_reports') {
    const sender = getEmployeeRefById(from_employee_id);
    return pmsEmployeesCatalog
      .filter((e) => {
        if (e.id === from_employee_id) return false;
        if (entity_id && e.entity_id !== entity_id) return false;
        return sender ? e.organization_unit_id === sender.organization_unit_id || sender.organization_unit_id === 53 : true;
      })
      .map((e) => e.id);
  }

  return [];
}

export const performanceFeedbackStore = ref<PerformanceFeedbackRecord[]>([
  {
    id: 1,
    entity_id: 20,
    performance_period_id: 2,
    audience: 'employee',
    to_employee_id: 203,
    to_performance_team_id: null,
    to_organization_unit_id: null,
    subject: '24-hour renewal turnaround',
    from_employee_id: 202,
    feedback_type: 'praise',
    scorecard_objective_id: 1,
    message:
      '<p>Dawit closed all backlog license renewal dossiers inside 24 hours during the January peak intake while maintaining full completeness verification across commercial applicants.</p>',
    is_private: false,
    occurred_at: '2026-01-22',
    state: 'active'
  },
  {
    id: 2,
    entity_id: 20,
    performance_period_id: 2,
    audience: 'direct_reports',
    to_employee_id: null,
    to_performance_team_id: null,
    to_organization_unit_id: null,
    subject: 'Evidence naming convention reminder',
    from_employee_id: 202,
    feedback_type: 'coaching',
    scorecard_objective_id: null,
    message:
      '<p>Before submitting monthly actual evidence bundles, please prefix every attached inspection PDF with the docket ID and reporting month so audit sampling stays fast.</p>',
    is_private: false,
    occurred_at: '2026-02-05',
    state: 'active'
  },
  {
    id: 3,
    entity_id: 20,
    performance_period_id: 2,
    audience: 'employee',
    to_employee_id: 202,
    to_performance_team_id: null,
    to_organization_unit_id: null,
    subject: 'Pre-review weighting calibration request',
    from_employee_id: 203,
    feedback_type: 'request',
    scorecard_objective_id: 2,
    message:
      '<p>Requesting a 20-minute calibration check before mid-year review locks so we confirm how expedited digital renewals map to the customer service weight.</p>',
    is_private: true,
    occurred_at: '2026-02-18',
    state: 'active'
  },
  {
    id: 4,
    entity_id: 3,
    performance_period_id: 4,
    audience: 'employee',
    to_employee_id: 22,
    to_performance_team_id: null,
    to_organization_unit_id: null,
    subject: 'Delayed payroll cutoff reconciliation',
    from_employee_id: 44,
    feedback_type: 'corrective',
    scorecard_objective_id: null,
    message:
      '<p>Three branch overtime variance sheets arrived after cutoff without variance notes attached. Please institute a T-2 day pre-cutoff desk check starting next cycle.</p>',
    is_private: true,
    occurred_at: '2026-02-10',
    state: 'active'
  },
  {
    id: 5,
    entity_id: 20,
    performance_period_id: 1,
    audience: 'performance_team',
    to_employee_id: null,
    to_performance_team_id: 1,
    to_organization_unit_id: null,
    subject: 'Zero-defect Q1 queue handoff',
    from_employee_id: 201,
    feedback_type: 'praise',
    scorecard_objective_id: 1,
    message:
      '<p>Licensing Team 1 finished Q1 service-level triage with zero SLA breaches and documented handoff checklists for incoming junior officers.</p>',
    is_private: false,
    occurred_at: '2026-03-04',
    state: 'active'
  },
  {
    id: 6,
    entity_id: 20,
    performance_period_id: 1,
    audience: 'organization_unit',
    to_employee_id: null,
    to_performance_team_id: null,
    to_organization_unit_id: 52,
    subject: 'Field safety checklist update',
    from_employee_id: 201,
    feedback_type: 'coaching',
    scorecard_objective_id: null,
    message:
      '<p>Updated site inspection scoring rubrics are active for all Inspection Directorate officers ahead of Q2 regional compliance audits.</p>',
    is_private: false,
    occurred_at: '2026-03-15',
    state: 'inactive'
  }
]);

export const performanceFeedbackRecipientsStore = ref<PerformanceFeedbackRecipientRecord[]>([
  {
    id: 1,
    entity_id: 20,
    performance_feedback_id: 1,
    employee_id: 203,
    read_at: '2026-01-22 14:15:00',
    state: 'active'
  },
  {
    id: 2,
    entity_id: 20,
    performance_feedback_id: 2,
    employee_id: 203,
    read_at: '2026-02-05 16:40:00',
    state: 'active'
  },
  {
    id: 3,
    entity_id: 20,
    performance_feedback_id: 2,
    employee_id: 204,
    read_at: '2026-02-06 09:05:00',
    state: 'active'
  },
  {
    id: 4,
    entity_id: 20,
    performance_feedback_id: 2,
    employee_id: 205,
    read_at: null,
    state: 'active'
  },
  {
    id: 5,
    entity_id: 20,
    performance_feedback_id: 2,
    employee_id: 206,
    read_at: null,
    state: 'active'
  },
  {
    id: 6,
    entity_id: 20,
    performance_feedback_id: 3,
    employee_id: 202,
    read_at: null,
    state: 'active'
  },
  {
    id: 7,
    entity_id: 3,
    performance_feedback_id: 4,
    employee_id: 22,
    read_at: '2026-02-11 08:30:00',
    state: 'active'
  },
  {
    id: 8,
    entity_id: 20,
    performance_feedback_id: 5,
    employee_id: 202,
    read_at: '2026-03-04 17:10:00',
    state: 'active'
  },
  {
    id: 9,
    entity_id: 20,
    performance_feedback_id: 5,
    employee_id: 203,
    read_at: '2026-03-05 08:20:00',
    state: 'active'
  },
  {
    id: 10,
    entity_id: 20,
    performance_feedback_id: 5,
    employee_id: 204,
    read_at: null,
    state: 'active'
  },
  {
    id: 11,
    entity_id: 20,
    performance_feedback_id: 6,
    employee_id: 207,
    read_at: null,
    state: 'inactive'
  }
]);

export function getFeedbackRecipients(feedbackId: number): PerformanceFeedbackRecipientRecord[] {
  return performanceFeedbackRecipientsStore.value.filter(
    (r) => r.performance_feedback_id === feedbackId
  );
}

export function getFeedbackReadSummary(feedbackId: number): {
  total: number;
  read: number;
  unread: number;
  status: FeedbackReadStatus;
  label: string;
  color: BadgeColor;
} {
  const rows = getFeedbackRecipients(feedbackId);
  const total = rows.length;
  const read = rows.filter((r) => Boolean(r.read_at)).length;
  const unread = total - read;
  if (total === 0) {
    return {
      total: 0,
      read: 0,
      unread: 0,
      status: 'unread',
      label: '0 / 0 Read',
      color: 'gray'
    };
  }
  if (read === total) {
    return {
      total,
      read,
      unread: 0,
      status: 'all_read',
      label: `${read} / ${total} Read`,
      color: 'success'
    };
  }
  if (read === 0) {
    return {
      total,
      read: 0,
      unread,
      status: 'unread',
      label: `0 / ${total} Read`,
      color: 'warning'
    };
  }
  return {
    total,
    read,
    unread,
    status: 'pending',
    label: `${read} / ${total} Read`,
    color: 'blue'
  };
}

export function getPeriodLabelById(periodId: number): string {
  const p = getPeriodRefById(periodId);
  return p ? p.name : `Period #${periodId}`;
}

export function getEntityLabelById(entityId: number): string {
  const e = getEntityById(entityId);
  return e ? e.name : `Entity #${entityId}`;
}

export function nextFeedbackId(): number {
  return performanceFeedbackStore.value.reduce((m, r) => Math.max(m, r.id), 0) + 1;
}

export function nextFeedbackRecipientId(): number {
  return performanceFeedbackRecipientsStore.value.reduce((m, r) => Math.max(m, r.id), 0) + 1;
}

export { pmsOrgUnitsCatalog, pmsTeamsCatalog, pmsEmployeesCatalog, performancePeriodsStore };
