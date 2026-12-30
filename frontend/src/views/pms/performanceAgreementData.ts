import { ref } from 'vue';
import type { BadgeColor } from '../../components/common/ui/BaseBadge.vue';
import type { UploadedDocumentFile } from '../../components/common/forms/FormFileUpload.vue';
import { todayIso } from '../../utils/dateFormat';
import { isRichTextEmpty, safeRichHtml } from '../../utils/richText';
import { mandateRoleOptions, mandatesStore } from './d1/mandatesData';
import { scorecardLevelsStore } from './d1/pmsFrameworkData';
import { performancePeriodsStore, type PerformancePeriodRecord } from './performancePeriodData';
import {
  scorecardsStore,
  pmsCommitteesCatalog,
  pmsFormTemplatesCatalog,
  getEmployeeRefById,
  getPeriodRefById,
  SIGNED_IN_EMPLOYEE_ID,
  type ScorecardRecord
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
  /** Scanned copies: DocumentAttachment rows of the agreement. */
  documents: UploadedDocumentFile[];
  state: 'active' | 'inactive';
  logs: AgreementActivityLogEntry[];
}

export const agreementStateOptions: Array<{
  value: PerformanceAgreementState;
  label: string;
}> = [
  { value: 'draft', label: 'Draft' },
  { value: 'awaiting_subject', label: 'Awaiting Employee' },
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
  const last = Math.max(112, ...performanceAgreementsStore.value.map((a) => Number(a.code.split('-').pop()) || 0));
  return `PAG-${tag}-${String(last + 1).padStart(4, '0')}`;
}

export function getLatestAgreementForScorecard(
  scorecardId: number
): PerformanceAgreementRecord | null {
  const matches = performanceAgreementsStore.value
    .filter((a) => a.scorecard_id === scorecardId && a.state === 'active' && a.agreement_state !== 'void')
    .sort((a, b) => b.version - a.version || b.id - a.id);
  return matches[0] || null;
}

/** Sample dates move with today, so there is always one coming up and one late. */
const addDays = (days: number): string => {
  const [y, m, d] = todayIso().split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
};

const signedCopy = (file_name: string): UploadedDocumentFile[] => [
  { id: 1, file_name, file_size: 184320, mime_type: 'application/pdf', uploaded_by: 'Human Resources', uploaded_at: '2026-08-03' }
];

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
    documents: signedCopy('PAG-2018EC-0002_Signed_Form03.pdf'),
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
    documents: signedCopy('PAG-2018EC-0042_Signed_Form10.pdf'),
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
    documents: signedCopy('PAG-FY27-0107_BSC_Agreement.pdf'),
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
    documents: [],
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
    code: 'PAG-FY2027-0110',
    entity_id: 3,
    scorecard_id: 8,
    performance_period_id: 4,
    subject_employee_id: 44,
    supervisor_employee_id: 45,
    committee_id: null,
    agreement_state: 'awaiting_subject',
    due_date: addDays(4),
    subject_signed_at: null,
    declined_at: null,
    decline_reason: null,
    supervisor_signed_at: null,
    implementation_approach:
      'Close every branch ledger by working day 5 and review open items with branch accountants each Monday.',
    support_commitments: 'Approve one more accountant for the closing week and give finance first access to the new reporting tool.',
    version: 1,
    performance_form_template_id: 4,
    amended_from_id: null,
    documents: [],
    state: 'active',
    logs: [{ id: 5101, category: 'lifecycle', actor: 'Getachew Worku', action: 'sent PAG-FY2027-0110 to Marta Tadesse to sign.', changed_at: addDays(-7) }]
  },
  {
    id: 6,
    code: 'PAG-FY2027-0111',
    entity_id: 3,
    scorecard_id: 9,
    performance_period_id: 4,
    subject_employee_id: 46,
    supervisor_employee_id: 44,
    committee_id: null,
    agreement_state: 'declined',
    due_date: addDays(-8),
    subject_signed_at: null,
    declined_at: `${addDays(-10)} 14:20`,
    decline_reason: 'Closing in 5 working days is not possible while I also prepare the branch tax files alone.',
    supervisor_signed_at: null,
    implementation_approach: 'Reconcile bank accounts daily and close the ledger by working day 5.',
    support_commitments: 'Weekly check-in with the Finance Director.',
    version: 1,
    performance_form_template_id: 4,
    amended_from_id: null,
    documents: [],
    state: 'active',
    logs: [
      { id: 6102, category: 'signature', actor: 'Hana Worku', action: 'declined PAG-FY2027-0111.', changed_at: addDays(-10) },
      { id: 6101, category: 'lifecycle', actor: 'Marta Tadesse', action: 'sent PAG-FY2027-0111 to Hana Worku to sign.', changed_at: addDays(-12) }
    ]
  },
  {
    id: 7,
    code: 'PAG-FY2027-0112',
    entity_id: 3,
    scorecard_id: 9,
    performance_period_id: 4,
    subject_employee_id: 46,
    supervisor_employee_id: 44,
    committee_id: null,
    agreement_state: 'awaiting_supervisor',
    due_date: addDays(-2),
    subject_signed_at: `${addDays(-3)} 10:05`,
    declined_at: null,
    decline_reason: null,
    supervisor_signed_at: null,
    implementation_approach: 'Reconcile bank accounts daily and close the ledger by working day 5.',
    support_commitments: 'Weekly check-in with the Finance Director. Rahel Desta takes over the branch tax files during closing week.',
    version: 2,
    performance_form_template_id: 4,
    amended_from_id: 6,
    documents: [],
    state: 'active',
    logs: [
      { id: 7102, category: 'signature', actor: 'Hana Worku', action: 'signed PAG-FY2027-0112.', changed_at: addDays(-3) },
      { id: 7101, category: 'amendment', actor: 'Marta Tadesse', action: 'sent PAG-FY2027-0112 as a new offer after PAG-FY2027-0111 was declined.', changed_at: addDays(-7) }
    ]
  }
]);

// ─── Who takes part ──────────────────────────────────────────────────────────

/** Head of each unit: who signs for a unit's plan. The backend reads this from the organisation structure. */
const UNIT_HEADS: Record<number, number> = { 6: 44, 51: 202, 52: 207, 53: 201, 61: 301 };

/** Who commits to a plan: the employee, or the head of the unit it belongs to. */
export const agreementSubjectId = (card: ScorecardRecord): number | null =>
  card.employee_id ?? UNIT_HEADS[card.organization_unit_id ?? 0] ?? null;

/** Head of each entity, also read from the organisation structure by the backend. */
const ENTITY_HEADS: Record<number, number> = { 3: 45, 20: 201, 30: 301 };

/** Whom the plan's level says it is signed with, and why. Without a rule it is the scorecard's own supervisor. */
export function agreementCounterparty(card: ScorecardRecord): { id: number | null; committeeId: number | null; why: string } {
  const level = levelOf(card);
  const entityHead = ENTITY_HEADS[card.entity_id] ?? null;
  const signedWith = (id: number | null, who: string) => ({ id, committeeId: null, why: `Scorecards of this level are signed with ${who}.` });

  const mandate = level?.agreement_counterparty_mandate_lookup_value_id;
  if (mandate) {
    const today = todayIso();
    const holders = mandatesStore.value.filter(
      (m) =>
        m.state === 'active' &&
        m.entity_id === card.entity_id &&
        m.mandate_role === mandate &&
        [null, card.organization_unit_id].includes(m.scope_organization_unit_id) &&
        m.effective_from <= today &&
        (!m.effective_to || m.effective_to >= today)
    );
    // The body named for this unit comes before the one for the whole entity
    const holder = holders.find((m) => m.scope_organization_unit_id) ?? holders[0];
    const role = mandateRoleOptions.find((o) => o.value === mandate)?.label ?? mandate;
    return {
      ...signedWith(UNIT_HEADS[holder?.organization_unit_id ?? 0] ?? null, `the body responsible for ${role}`),
      committeeId: holder?.committee_id ?? null
    };
  }
  switch (level?.agreement_counterparty_rule_lookup_value_id) {
    case 'entity_head':
      return signedWith(entityHead, 'the head of the entity');
    case 'subject_unit_head':
      return signedWith(UNIT_HEADS[card.organization_unit_id ?? 0] ?? null, 'the head of the unit');
    case 'parent_unit_head':
      // Every sample unit sits directly under its entity
      return signedWith(entityHead, 'the head of the unit above');
    case 'ancestor_level_head': {
      const tierId = level.agreement_counterparty_scorecard_level_id;
      let above = getScorecardRefById(card.parent_id);
      while (above && above.scorecard_level_id !== tierId) above = getScorecardRefById(above.parent_id);
      const tier = scorecardLevelsStore.find((l) => l.id === tierId)?.name ?? 'level above';
      return signedWith(above && agreementSubjectId(above), `the head at the ${tier} level`);
    }
    default:
      return { id: card.supervisor_employee_id, committeeId: null, why: '' };
  }
}

/** Who it is made to. Empty when that is the same person as the employee, so someone must choose. */
export const agreementSupervisorId = (card: ScorecardRecord): number | null => {
  const { id } = agreementCounterparty(card);
  return id === agreementSubjectId(card) ? null : id;
};

// ─── One agreement per plan and window ───────────────────────────────────────

const OPEN: PerformanceAgreementState[] = ['draft', 'awaiting_subject', 'awaiting_supervisor'];
const PLAN_READY = ['approved', 'agreed', 'locked', 'in_progress'];

const levelOf = (card: ScorecardRecord) => scorecardLevelsStore.find((l) => l.id === card.scorecard_level_id);

const agreementsOf = (scorecardId: number, periodId: number) =>
  performanceAgreementsStore.value.filter(
    (a) => a.state === 'active' && a.scorecard_id === scorecardId && a.performance_period_id === periodId
  );

/** A quarter lies in the year too, through its half-year. */
function isInside(period: PerformancePeriodRecord, id: number): boolean {
  let above = getPeriodRefById(period.parent_id);
  while (above && above.id !== id) above = getPeriodRefById(above.parent_id);
  return above !== null;
}

/** Windows a plan is signed for: its own period, or the shorter ones inside it when its level re-signs more often. */
export function agreementPeriods(card: ScorecardRecord): PerformancePeriodRecord[] {
  const own = getPeriodRefById(card.performance_period_id);
  if (!own) return [];
  const rhythm = levelOf(card)?.agreement_period_type_lookup_value_id;
  const shorter =
    rhythm && rhythm !== own.period_type
      ? performancePeriodsStore.value.filter((p) => p.state === 'active' && p.period_type === rhythm && isInside(p, own.id))
      : [];
  return shorter.length ? shorter : [own];
}

/** Why no agreement can be made for this plan and window, or empty when it can. */
export function agreementBlocker(card: ScorecardRecord, periodId: number, ignoreId?: number | null, replacesId?: number | null): string {
  if (card.state !== 'active' || !PLAN_READY.includes(card.scorecard_state)) return 'Approve the scorecard first.';
  if (!levelOf(card)?.requires_agreement) return 'Scorecards of this level need no agreement.';
  const others = agreementsOf(card.id, periodId).filter((a) => a.id !== ignoreId);
  const open = others.find((a) => OPEN.includes(a.agreement_state));
  if (open) return `${open.code} is still open for this scorecard.`;
  const signed = others.find((a) => a.agreement_state === 'signed' && a.id !== replacesId);
  return signed ? `${signed.code} is already signed. Amend it instead.` : '';
}

export const freeAgreementPeriods = (card: ScorecardRecord, ignoreId?: number | null): PerformancePeriodRecord[] =>
  agreementPeriods(card).filter((p) => !agreementBlocker(card, p.id, ignoreId));

/** The plan a replacement is made on: its approved revision when there is one, else the same plan. */
export function replacementScorecard(rec: PerformanceAgreementRecord): ScorecardRecord | null {
  const same = getScorecardRefById(rec.scorecard_id);
  const revised = scorecardsStore.value.find(
    (s) =>
      s.revised_from_id === rec.scorecard_id &&
      s.employee_id === same?.employee_id &&
      s.organization_unit_id === same?.organization_unit_id &&
      PLAN_READY.includes(s.scorecard_state)
  );
  return revised ?? same;
}

/** The newer version made from this one, unless it was voided. */
export const replacementOf = (rec: PerformanceAgreementRecord): PerformanceAgreementRecord | null =>
  performanceAgreementsStore.value.find((a) => a.amended_from_id === rec.id && a.state === 'active' && a.agreement_state !== 'void') ?? null;

/** Why this agreement cannot get a new version, or empty when it can. */
export function replaceBlocker(rec: PerformanceAgreementRecord): string {
  if (rec.state !== 'active' || !['signed', 'declined'].includes(rec.agreement_state)) return 'Only a signed or declined agreement can be replaced.';
  const next = replacementOf(rec);
  if (next) return `${next.code} already replaces it.`;
  const card = replacementScorecard(rec);
  return card ? agreementBlocker(card, rec.performance_period_id, null, rec.id) : 'Its scorecard no longer exists.';
}

export const signedAgreementForScorecard = (scorecardId: number): PerformanceAgreementRecord | null =>
  performanceAgreementsStore.value.find((a) => a.scorecard_id === scorecardId && a.state === 'active' && a.agreement_state === 'signed') ?? null;

/** Past its due date with a signature still missing. */
export const isAgreementLate = (rec: PerformanceAgreementRecord): boolean =>
  rec.state === 'active' && OPEN.includes(rec.agreement_state) && rec.due_date !== '' && rec.due_date < todayIso();

// ─── Offering and signing ────────────────────────────────────────────────────

/** Whose signature is next. Nobody else can sign or decline. */
export function nextSignerId(rec: PerformanceAgreementRecord): number | null {
  if (rec.state !== 'active') return null;
  if (rec.agreement_state === 'awaiting_subject') return rec.subject_employee_id;
  return rec.agreement_state === 'awaiting_supervisor' ? rec.supervisor_employee_id : null;
}

export const isMyTurn = (rec: PerformanceAgreementRecord): boolean => nextSignerId(rec) === SIGNED_IN_EMPLOYEE_ID;

const nowStamp = (): string => `${todayIso()} ${new Date().toTimeString().slice(0, 5)}`;

const addLog = (rec: PerformanceAgreementRecord, category: AgreementActivityLogEntry['category'], action: string) =>
  rec.logs.unshift({
    id: Date.now() + rec.logs.length,
    category,
    actor: getEmployeeRefById(SIGNED_IN_EMPLOYEE_ID)?.name ?? 'User',
    action,
    changed_at: todayIso()
  });

export interface AgreementTerms {
  scorecard_id: number;
  performance_period_id: number;
  subject_employee_id: number;
  supervisor_employee_id: number;
  committee_id: number | null;
  due_date: string;
  performance_form_template_id: number | null;
  implementation_approach: string;
  support_commitments: string;
}

const cleanText = (html: string): string | null => (isRichTextEmpty(html) ? null : safeRichHtml(html));

/** What still stops this from being sent to sign, or empty when nothing does. */
export function partiesProblem(subjectId: number | null, supervisorId: number | null): string {
  if (!supervisorId) return 'Select the supervisor.';
  return subjectId === supervisorId ? 'The employee and the supervisor must be two different people.' : '';
}

/** Saves the terms on a new agreement, or on the draft being edited, and sends it to the employee unless it stays a draft. */
export function saveAgreement(
  terms: AgreementTerms,
  options: { asDraft?: boolean; edit?: PerformanceAgreementRecord | null; replaces?: PerformanceAgreementRecord | null } = {}
): PerformanceAgreementRecord {
  const card = getScorecardRefById(terms.scorecard_id)!;
  const fields = {
    ...terms,
    entity_id: card.entity_id,
    implementation_approach: cleanText(terms.implementation_approach),
    support_commitments: cleanText(terms.support_commitments),
    agreement_state: (options.asDraft ? 'draft' : 'awaiting_subject') as PerformanceAgreementState
  };
  const to = getEmployeeRefById(terms.subject_employee_id)?.name ?? 'the employee';
  if (options.edit) {
    Object.assign(options.edit, fields);
    addLog(options.edit, 'lifecycle', options.asDraft ? `updated the draft ${options.edit.code}.` : `sent ${options.edit.code} to ${to} to sign.`);
    return options.edit;
  }
  // A plan whose last offer was declined continues that line of versions
  const from =
    options.replaces ??
    agreementsOf(terms.scorecard_id, terms.performance_period_id)
      .filter((a) => a.agreement_state === 'declined' && !replacementOf(a))
      .sort((a, b) => b.version - a.version)[0] ??
    null;
  const code = generateAgreementCode(terms.performance_period_id);
  performanceAgreementsStore.value.unshift({
    ...fields,
    id: Math.max(0, ...performanceAgreementsStore.value.map((a) => a.id)) + 1,
    code,
    subject_signed_at: null,
    declined_at: null,
    decline_reason: null,
    supervisor_signed_at: null,
    version: from ? from.version + 1 : 1,
    amended_from_id: from?.id ?? null,
    documents: [],
    state: 'active',
    logs: []
  });
  const made = performanceAgreementsStore.value[0];
  const reason = from ? ` as version ${made.version}, replacing ${from.code}` : '';
  addLog(made, from ? 'amendment' : 'lifecycle', options.asDraft ? `saved the draft ${code}${reason}.` : `sent ${code} to ${to} to sign${reason}.`);
  return made;
}

/** Sends a saved draft to the employee. Returns what is missing, or empty when it was sent. */
export function sendDraft(rec: PerformanceAgreementRecord): string {
  const card = getScorecardRefById(rec.scorecard_id);
  const problem =
    partiesProblem(rec.subject_employee_id, rec.supervisor_employee_id) ||
    (rec.due_date ? '' : 'Select the due date.') ||
    (card ? agreementBlocker(card, rec.performance_period_id, rec.id, rec.amended_from_id) : 'Its scorecard no longer exists.');
  if (problem) return problem;
  rec.agreement_state = 'awaiting_subject';
  addLog(rec, 'lifecycle', `sent ${rec.code} to ${getEmployeeRefById(rec.subject_employee_id)?.name} to sign.`);
  return '';
}

/** Signs for the signed-in person when it is their turn: the employee first, then the supervisor. */
export function signAgreement(rec: PerformanceAgreementRecord): boolean {
  if (!isMyTurn(rec)) return false;
  addLog(rec, 'signature', `signed ${rec.code}.`);
  if (rec.agreement_state === 'awaiting_subject') {
    rec.subject_signed_at = nowStamp();
    rec.agreement_state = 'awaiting_supervisor';
    return true;
  }
  rec.supervisor_signed_at = nowStamp();
  rec.agreement_state = 'signed';
  // The earlier agreement counts until this moment
  const earlier = performanceAgreementsStore.value.find((a) => a.id === rec.amended_from_id);
  if (earlier?.agreement_state === 'signed') {
    earlier.agreement_state = 'amended';
    addLog(earlier, 'amendment', `replaced ${earlier.code} with ${rec.code}.`);
  }
  const card = getScorecardRefById(rec.scorecard_id);
  if (card?.scorecard_state === 'approved') card.scorecard_state = 'agreed';
  return true;
}

export function declineAgreement(rec: PerformanceAgreementRecord, reason: string): boolean {
  if (rec.agreement_state !== 'awaiting_subject' || !isMyTurn(rec) || !reason.trim()) return false;
  rec.declined_at = nowStamp();
  rec.decline_reason = reason.trim();
  rec.agreement_state = 'declined';
  addLog(rec, 'signature', `declined ${rec.code}.`);
  return true;
}

/** The supervisor may withdraw an offer until both have signed. */
export const canVoid = (rec: PerformanceAgreementRecord): boolean =>
  rec.state === 'active' && rec.supervisor_employee_id === SIGNED_IN_EMPLOYEE_ID && ['awaiting_subject', 'awaiting_supervisor'].includes(rec.agreement_state);

export function voidAgreement(rec: PerformanceAgreementRecord, reason: string): boolean {
  if (!canVoid(rec) || !reason.trim()) return false;
  rec.agreement_state = 'void';
  addLog(rec, 'lifecycle', `voided ${rec.code}: ${reason.trim()}`);
  return true;
}
