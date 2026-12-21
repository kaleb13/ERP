import { ref } from 'vue';
import type { BadgeColor } from '../../components/common/ui/BaseBadge.vue';
import {
  scorecardsStore,
  pmsCommitteesCatalog,
  pmsFormTemplatesCatalog,
  getEmployeeRefById,
  getPeriodRefById
} from './scorecardData';

// ═════════════════════════════════════════════════════════════════════════════
// HR SECTION 14.5 — PERFORMANCE AGREEMENTS (1 SQL TABLE)
// Authoritative SQL: PMS/hr_pms-v9.sql (lines 2372–2407)
// Table: PerformanceAgreement [DIST]
// ═════════════════════════════════════════════════════════════════════════════

export type PerformanceAgreementState =
  | 'draft'
  | 'awaiting_subject'
  | 'declined'
  | 'awaiting_supervisor'
  | 'signed'
  | 'amended'
  | 'void';

export interface AgreementActivityLogEntry {
  id: number;
  category: 'signature' | 'amendment' | 'lifecycle';
  actor: string;
  action: string;
  changed_at: string;
}

export interface PerformanceAgreementRecord {
  id: number;
  code: string;
  entity_id: number;
  scorecard_id: number;
  performance_period_id: number;
  subject_employee_id: number;
  supervisor_employee_id: number;
  committee_id: number | null;
  agreement_state: PerformanceAgreementState;
  due_date: string;
  subject_signed_at: string | null;
  declined_at: string | null;
  decline_reason: string | null;
  supervisor_signed_at: string | null;
  support_commitments: string | null;
  implementation_approach: string | null;
  version: number;
  performance_form_template_id: number | null;
  amended_from_id: number | null;
  signed_attachment_name: string | null;
  state: 'active' | 'inactive';
  logs: AgreementActivityLogEntry[];
}

export const agreementStateOptions: Array<{
  value: PerformanceAgreementState;
  label: string;
}> = [
  { value: 'draft', label: 'Draft' },
  { value: 'awaiting_subject', label: 'Awaiting Subject' },
  { value: 'awaiting_supervisor', label: 'Awaiting Supervisor' },
  { value: 'signed', label: 'Signed' },
  { value: 'declined', label: 'Declined' },
  { value: 'amended', label: 'Amended' },
  { value: 'void', label: 'Void' }
];

export function getAgreementStateLabel(s: PerformanceAgreementState): string {
  return agreementStateOptions.find((o) => o.value === s)?.label || s;
}

export function getAgreementStateColor(s: PerformanceAgreementState): BadgeColor {
  switch (s) {
    case 'draft':
      return 'warning';
    case 'awaiting_subject':
      return 'blue';
    case 'awaiting_supervisor':
      return 'indigo';
    case 'signed':
      return 'success';
    case 'declined':
      return 'error';
    case 'amended':
      return 'purple';
    case 'void':
      return 'error';
  }
}

export const getScorecardRefById = (id?: number | null) =>
  scorecardsStore.value.find((s) => s.id === id) || null;

export const getCommitteeRefById = (id?: number | null) =>
  pmsCommitteesCatalog.find((c) => c.id === id) || null;

export const getFormTemplateRefById = (id?: number | null) =>
  pmsFormTemplatesCatalog.find((t) => t.id === id) || null;

export function resolveAgreementDisplayTitle(rec: PerformanceAgreementRecord): string {
  const emp = getEmployeeRefById(rec.subject_employee_id);
  const sc = getScorecardRefById(rec.scorecard_id);
  if (emp) {
    return `${emp.name} Agreement`;
  }
  return sc ? sc.name : rec.code;
}

export function resolveAgreementCounterpartyLabel(rec: PerformanceAgreementRecord): string {
  const sup = getEmployeeRefById(rec.supervisor_employee_id);
  const com = getCommitteeRefById(rec.committee_id);
  if (com && sup) {
    return `${com.name} (${sup.name})`;
  }
  if (com) return com.name;
  return sup ? sup.name : '—';
}

export function generateAgreementCode(periodId: number): string {
  const period = getPeriodRefById(periodId);
  const tag = period ? period.code.replace(/^PP-/, '') : '2026';
  const seq = String(performanceAgreementsStore.value.length + 50).padStart(4, '0');
  return `PAG-${tag}-${seq}`;
}

export function getLatestAgreementForScorecard(
  scorecardId: number
): PerformanceAgreementRecord | null {
  const matches = performanceAgreementsStore.value
    .filter((a) => a.scorecard_id === scorecardId && a.state === 'active')
    .sort((a, b) => b.version - a.version || b.id - a.id);
  return matches[0] || null;
}

// ─── Seeded PerformanceAgreement Records (hr_pms-v9.sql lines 2400–2407) ─────

export const performanceAgreementsStore = ref<PerformanceAgreementRecord[]>([
  {
    id: 1,
    code: 'PAG-2018EC-0002',
    entity_id: 20,
    scorecard_id: 2,
    performance_period_id: 1,
    subject_employee_id: 202,
    supervisor_employee_id: 201,
    committee_id: 21,
    agreement_state: 'signed',
    due_date: '2026-07-22',
    subject_signed_at: '2026-07-20',
    declined_at: null,
    decline_reason: null,
    supervisor_signed_at: '2026-07-21',
    implementation_approach:
      'Deploy daily e-licensing intake triage across Licensing Teams 1 and 2 and hold Friday afternoon backlog reviews.',
    support_commitments:
      'Provide dedicated portal integration support from ICT Directorate and authorize 2 temporary peak-window examiners in Q1.',
    version: 1,
    performance_form_template_id: 2,
    amended_from_id: null,
    signed_attachment_name: 'PAG-2018EC-0002_Signed_Form03.pdf',
    state: 'active',
    logs: [
      {
        id: 1003,
        category: 'signature',
        actor: 'Girma Bekele',
        action: 'counter-signed PAG-2018EC-0002 on behalf of Bureau Management Committee.',
        changed_at: '2026-07-21'
      },
      {
        id: 1002,
        category: 'signature',
        actor: 'Tigist Alemu',
        action: 'signed PAG-2018EC-0002 committing Licensing Process Directorate targets.',
        changed_at: '2026-07-20'
      },
      {
        id: 1001,
        category: 'lifecycle',
        actor: 'Plan & Change Directorate',
        action: 'issued performance agreement PAG-2018EC-0002 from approved scorecard SC-2018EC-0002.',
        changed_at: '2026-07-19'
      }
    ]
  },
  {
    id: 2,
    code: 'PAG-2018EC-0042',
    entity_id: 20,
    scorecard_id: 3,
    performance_period_id: 2,
    subject_employee_id: 204,
    supervisor_employee_id: 202,
    committee_id: null,
    agreement_state: 'signed',
    due_date: '2026-07-22',
    subject_signed_at: '2026-07-21',
    declined_at: null,
    decline_reason: null,
    supervisor_signed_at: '2026-07-22',
    implementation_approach:
      'Verify completeness checklists at first applicant intake and log daily clearance progress in Team 1 stand-ups.',
    support_commitments:
      'Weekly coaching on complex commercial registration cases and timely release of Tender Committee sitting schedules.',
    version: 1,
    performance_form_template_id: 3,
    amended_from_id: null,
    signed_attachment_name: 'PAG-2018EC-0042_Signed_Form10.pdf',
    state: 'active',
    logs: [
      {
        id: 2003,
        category: 'signature',
        actor: 'Tigist Alemu',
        action: 'counter-signed PAG-2018EC-0042 and confirmed H1 individual commitment.',
        changed_at: '2026-07-22'
      },
      {
        id: 2002,
        category: 'signature',
        actor: 'Selamawit Kebede',
        action: 'signed PAG-2018EC-0042 accepting 320-file H1 target and 5-day turnaround standard.',
        changed_at: '2026-07-21'
      },
      {
        id: 2001,
        category: 'lifecycle',
        actor: 'Tigist Alemu',
        action: 'issued H1 agreement offer PAG-2018EC-0042 on SC-2018EC-0042.',
        changed_at: '2026-07-20'
      }
    ]
  },
  {
    id: 3,
    code: 'PAG-FY27-0107',
    entity_id: 3,
    scorecard_id: 5,
    performance_period_id: 4,
    subject_employee_id: 22,
    supervisor_employee_id: 44,
    committee_id: null,
    agreement_state: 'signed',
    due_date: '2026-08-07',
    subject_signed_at: '2026-08-02',
    declined_at: null,
    decline_reason: null,
    supervisor_signed_at: '2026-08-02',
    implementation_approach:
      'Automate branch payroll cut-off validation by working day 2 and pre-reconcile statutory pension ledgers before month-end.',
    support_commitments:
      'Enforce branch attendance lock by month-end day 1 and sponsor ERP tax filing connector upgrade.',
    version: 1,
    performance_form_template_id: 4,
    amended_from_id: null,
    signed_attachment_name: 'PAG-FY27-0107_BSC_Agreement.pdf',
    state: 'active',
    logs: [
      {
        id: 3002,
        category: 'signature',
        actor: 'Marta Tadesse',
        action: 'counter-signed PAG-FY27-0107 and moved SC-FY27-0107 to Agreed.',
        changed_at: '2026-08-02'
      },
      {
        id: 3001,
        category: 'signature',
        actor: 'Rahel Desta',
        action: 'signed FY 2027 performance agreement PAG-FY27-0107.',
        changed_at: '2026-08-02'
      }
    ]
  },
  {
    id: 4,
    code: 'PAG-2018EC-0047',
    entity_id: 20,
    scorecard_id: 4,
    performance_period_id: 2,
    subject_employee_id: 203,
    supervisor_employee_id: 202,
    committee_id: null,
    agreement_state: 'declined',
    due_date: '2026-12-12',
    subject_signed_at: null,
    declined_at: '2026-12-08',
    decline_reason:
      'Tightened 4.5-day corporate file turnaround requires batch TIN verification API access before commitment can be signed.',
    supervisor_signed_at: null,
    implementation_approach:
      'Prioritize multi-shareholder corporate licence reviews and conduct weekly 1-to-5 e-portal clinics.',
    support_commitments:
      'Provide senior legal opinion turnaround within 24 hours on contested articles of association.',
    version: 1,
    performance_form_template_id: 3,
    amended_from_id: null,
    signed_attachment_name: null,
    state: 'active',
    logs: [
      {
        id: 4002,
        category: 'signature',
        actor: 'Dawit Teshome',
        action: 'declined PAG-2018EC-0047 requesting TIN verification access and target volume adjustment.',
        changed_at: '2026-12-08'
      },
      {
        id: 4001,
        category: 'lifecycle',
        actor: 'Tigist Alemu',
        action: 'issued agreement offer PAG-2018EC-0047 for H1 review.',
        changed_at: '2026-12-06'
      }
    ]
  },
  {
    id: 5,
    code: 'PAG-2018EC-0048',
    entity_id: 20,
    scorecard_id: 4,
    performance_period_id: 2,
    subject_employee_id: 203,
    supervisor_employee_id: 202,
    committee_id: null,
    agreement_state: 'awaiting_subject',
    due_date: '2026-12-18',
    subject_signed_at: null,
    declined_at: null,
    decline_reason: null,
    supervisor_signed_at: null,
    implementation_approach:
      'Process 280 complex corporate files using the newly provisioned batch TIN verification gateway within 4.5 working days.',
    support_commitments:
      'Batch TIN verification gateway credentials provisioned; legal desk SLA fixed at 24 hours.',
    version: 2,
    performance_form_template_id: 3,
    amended_from_id: 4,
    signed_attachment_name: null,
    state: 'active',
    logs: [
      {
        id: 5001,
        category: 'amendment',
        actor: 'Tigist Alemu',
        action: 'issued replacement agreement offer PAG-2018EC-0048 (v2) replacing declined offer PAG-2018EC-0047.',
        changed_at: '2026-12-09'
      }
    ]
  },
  {
    id: 6,
    code: 'PAG-2018EC-0049',
    entity_id: 20,
    scorecard_id: 1,
    performance_period_id: 1,
    subject_employee_id: 201,
    supervisor_employee_id: 201,
    committee_id: 21,
    agreement_state: 'awaiting_supervisor',
    due_date: '2026-07-22',
    subject_signed_at: '2026-07-19',
    declined_at: null,
    decline_reason: null,
    supervisor_signed_at: null,
    implementation_approach:
      'Chair monthly institutional BSC performance reviews across all core work processes and publish half-year citizen satisfaction results.',
    support_commitments:
      'Quarterly capital budget release coordination and oversight support from the Bureau Management Committee.',
    version: 1,
    performance_form_template_id: 1,
    amended_from_id: null,
    signed_attachment_name: null,
    state: 'active',
    logs: [
      {
        id: 6002,
        category: 'signature',
        actor: 'Girma Bekele',
        action: 'signed subject commitment on PAG-2018EC-0049; awaiting Bureau Management Committee counter-signature.',
        changed_at: '2026-07-19'
      },
      {
        id: 6001,
        category: 'lifecycle',
        actor: 'Plan & Change Directorate',
        action: 'prepared institutional performance agreement PAG-2018EC-0049.',
        changed_at: '2026-07-18'
      }
    ]
  }
]);
