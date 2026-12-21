import { ref } from 'vue';
import type { BadgeColor } from '../../components/common/ui/BaseBadge.vue';

// ═══════════════════════════════════════════════════════════════════════════
// MODULE #12: PROCUREMENT PERIOD CONTROL (PRMS01-14)
// Authoritative Schema: procurement-v4.sql (#12, lines 3381-3435)
// ═══════════════════════════════════════════════════════════════════════════

export type RowState = 'active' | 'inactive';

export type PeriodLockType = 'soft' | 'hard';

export type PeriodLockStatus =
  | 'open'
  | 'closing'
  | 'locked'
  | 'temporarily_reopened'
  | 'permanently_closed';

export interface ProcurementPeriodLockLogRecord {
  id: number;
  uuid?: string;
  reason: string;
  affected_document_count: number | null;
  affected_documents?: string[];
  changed_at: string;
  procurement_period_lock_id: number;
  from_status: PeriodLockStatus | null;
  to_status: PeriodLockStatus;
  document_id: number | null;
  document_code?: string | null;
  changed_by: string;
}

export interface ProcurementPeriodLockRecord {
  id: number;
  uuid?: string;
  period_from: string;
  period_to: string;
  allows_backdated_receipt: boolean;
  locked_at: string | null;
  reopen_expires_at: string | null;
  notes: string | null;
  lock_type: PeriodLockType;
  entity_id: number;
  entity_name: string;
  document_type_id: string | null; // NULL = every procurement document type
  document_type_label: string;
  accounting_period_id: number | null;
  accounting_period_label: string | null;
  accounting_period_gl_status?: 'open' | 'closed';
  fiscal_year_id: number;
  fiscal_year_label: string;
  locked_by: string | null;
  status: PeriodLockStatus;
  open_documents_count: number;
  affected_documents?: string[];
  logs: ProcurementPeriodLockLogRecord[];
  state: RowState;
}

// ─── Exact Lookup Options (procurement-v4.sql ##0.12) ───

export const periodLockTypeOptions: Array<{ value: PeriodLockType; label: string }> = [
  { value: 'hard', label: 'Hard Lock (Blocks Posting)' },
  { value: 'soft', label: 'Soft Lock (Warns & Allows Override)' }
];

export const periodLockStatusOptions: Array<{ value: PeriodLockStatus; label: string }> = [
  { value: 'open', label: 'Open' },
  { value: 'closing', label: 'Closing' },
  { value: 'locked', label: 'Locked' },
  { value: 'temporarily_reopened', label: 'Temporarily Reopened' },
  { value: 'permanently_closed', label: 'Permanently Closed' }
];

export const procurementDocumentTypeOptions: Array<{ value: string; code: string; label: string }> = [
  { value: 'PREQ', code: 'PREQ', label: 'PREQ — Purchase Requisition' },
  { value: 'RFQ', code: 'RFQ', label: 'RFQ — Request for Quotation / Tender' },
  { value: 'PO', code: 'PO', label: 'PO — Purchase Order' },
  { value: 'PGRN', code: 'PGRN', label: 'PGRN — Goods Receipt Note (GRN)' },
  { value: 'SACC', code: 'SACC', label: 'SACC — Service Acceptance' },
  { value: 'RTV', code: 'RTV', label: 'RTV — Supplier Return' },
  { value: 'MTCH', code: 'MTCH', label: 'MTCH — Invoice Match' },
  { value: 'APHO', code: 'APHO', label: 'APHO — AP Handover' },
  { value: 'CT', code: 'CT', label: 'CT — Procurement Contract' },
  { value: 'IMP', code: 'IMP', label: 'IMP — Import Shipment' }
];

export const fiscalYearOptions = [
  { value: '2026', label: 'FY 2026 (2025/2026)' },
  { value: '2027', label: 'FY 2027 (2026/2027)' }
];

export interface UpstreamAccountingPeriod {
  id: number;
  label: string;
  fiscal_year_id: number;
  fiscal_year_label: string;
  period_from: string;
  period_to: string;
  gl_status: 'open' | 'closed';
  estimated_open_docs: number;
}

export const accountingPeriodCatalog: UpstreamAccountingPeriod[] = [
  {
    id: 202606,
    label: 'June 2026 (Jun 1 – Jun 30, 2026)',
    fiscal_year_id: 2026,
    fiscal_year_label: 'FY 2026 (2025/2026)',
    period_from: '2026-06-01',
    period_to: '2026-06-30',
    gl_status: 'closed',
    estimated_open_docs: 0
  },
  {
    id: 202607,
    label: 'July 2026 (Jul 1 – Jul 31, 2026)',
    fiscal_year_id: 2026,
    fiscal_year_label: 'FY 2026 (2025/2026)',
    period_from: '2026-07-01',
    period_to: '2026-07-31',
    gl_status: 'open',
    estimated_open_docs: 3
  },
  {
    id: 202608,
    label: 'August 2026 (Aug 1 – Aug 31, 2026)',
    fiscal_year_id: 2026,
    fiscal_year_label: 'FY 2026 (2025/2026)',
    period_from: '2026-08-01',
    period_to: '2026-08-31',
    gl_status: 'open',
    estimated_open_docs: 7
  },
  {
    id: 202609,
    label: 'September 2026 (Sep 1 – Sep 30, 2026)',
    fiscal_year_id: 2026,
    fiscal_year_label: 'FY 2026 (2025/2026)',
    period_from: '2026-09-01',
    period_to: '2026-09-30',
    gl_status: 'open',
    estimated_open_docs: 11
  }
];

export const reopenRequestDocumentOptions = [
  { value: '9801', code: 'DOC-REOPEN-2026-014', label: 'DOC-REOPEN-2026-014 — Approved GRN-9880 Costing Reopen Request' },
  { value: '9802', code: 'DOC-REOPEN-2026-019', label: 'DOC-REOPEN-2026-019 — CFO Approved Late Invoice Cutoff Exception' },
  { value: '9803', code: 'DOC-REOPEN-2026-022', label: 'DOC-REOPEN-2026-022 — Emergency Month-End Adjustment Approval' }
];

// ─── Formatting & Semantic Badge Helpers ───

export function formatPeriodEnum(val: string | null | undefined): string {
  if (!val) return '—';
  return val
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export function lockTypeBadgeColor(type: PeriodLockType): BadgeColor {
  return type === 'hard' ? 'indigo' : 'blue';
}

export function lockStatusBadgeColor(status: PeriodLockStatus): BadgeColor {
  switch (status) {
    case 'open':
      return 'success';
    case 'closing':
      return 'blue';
    case 'locked':
      return 'indigo';
    case 'temporarily_reopened':
      return 'warning';
    case 'permanently_closed':
      return 'error';
  }
}

export function getDocumentTypeLabel(docTypeId: string | null): string {
  if (!docTypeId) return 'All Procurement Document Types';
  const found = procurementDocumentTypeOptions.find((d) => d.value === docTypeId);
  return found ? found.label : docTypeId;
}

const SAMPLE_DOCS_BY_TYPE: Record<string, string[]> = {
  PREQ: ['PREQ-2026-0112', 'PREQ-2026-0118', 'PREQ-2026-0124', 'PREQ-2026-0129', 'PREQ-2026-0135'],
  RFQ: ['RFQ-2026-0041', 'RFQ-2026-0048', 'RFQ-2026-0052', 'RFQ-2026-0059', 'RFQ-2026-0063'],
  PO: ['PO-2026-0455', 'PO-2026-0468', 'PO-2026-0474', 'PO-2026-0481', 'PO-2026-0489', 'PO-2026-0492', 'PO-2026-0501', 'PO-2026-0514', 'PO-2026-0520', 'PO-2026-0528', 'PO-2026-0534'],
  PGRN: ['GRN-9880', 'GRN-9884', 'GRN-9891', 'GRN-9902', 'GRN-9912', 'GRN-9918', 'GRN-9924'],
  SACC: ['SACC-2026-0018', 'SACC-2026-0021', 'SACC-2026-0025', 'SACC-2026-0029'],
  RTV: ['RTV-2026-0008', 'RTV-2026-0011', 'RTV-2026-0014'],
  MTCH: ['MTCH-2026-0210', 'MTCH-2026-0214', 'MTCH-2026-0219', 'MTCH-2026-0225'],
  APHO: ['APHO-2026-0088', 'APHO-2026-0092', 'APHO-2026-0097'],
  CT: ['CT-2026-012', 'CT-2026-013', 'CT-2026-015'],
  IMP: ['IMP-2026-031', 'IMP-2026-032', 'IMP-2026-033'],
  ALL: ['PO-2026-0455', 'GRN-9880', 'MTCH-2026-0210', 'PO-2026-0468', 'SACC-2026-0018', 'APHO-2026-0088', 'CT-2026-012', 'IMP-2026-031', 'PO-2026-0474', 'GRN-9884', 'RTV-2026-0008']
};

export function resolveAffectedDocumentNames(
  documentTypeId: string | null,
  count: number | null | undefined,
  explicit?: string[]
): string[] {
  if (explicit && explicit.length > 0) return explicit;
  const n = Math.max(0, Number(count || 0));
  if (n === 0) return [];
  const pool = SAMPLE_DOCS_BY_TYPE[documentTypeId || 'ALL'] || SAMPLE_DOCS_BY_TYPE.ALL;
  if (n <= pool.length) return pool.slice(0, n);
  const prefix = documentTypeId || 'DOC';
  const extra: string[] = [];
  for (let i = pool.length; i < n; i++) {
    extra.push(`${prefix}-2026-${String(600 + i).padStart(4, '0')}`);
  }
  return [...pool, ...extra];
}

// ─── Seed Store (Exact SQL Examples from procurement-v4.sql lines 3411-3435) ───

export const procurementPeriodLocksStore = ref<ProcurementPeriodLockRecord[]>([
  {
    id: 1,
    period_from: '2026-07-01',
    period_to: '2026-07-31',
    allows_backdated_receipt: false,
    locked_at: '2026-08-02T17:00:00Z',
    reopen_expires_at: null,
    notes:
      'July 2026 Purchase Order window is hard-locked for month-end commitment cutoff. Date all new Purchase Orders into August 2026 or request CFO-approved temporary reopen.',
    lock_type: 'hard',
    entity_id: 1,
    entity_name: 'Haleta Hospitality Group HQ',
    document_type_id: 'PO',
    document_type_label: 'PO — Purchase Order',
    accounting_period_id: 202607,
    accounting_period_label: 'July 2026 (Jul 1 – Jul 31, 2026)',
    accounting_period_gl_status: 'open',
    fiscal_year_id: 2026,
    fiscal_year_label: 'FY 2026 (2025/2026)',
    locked_by: 'Dawit Tadesse (Finance & Administration Director)',
    status: 'locked',
    open_documents_count: 0,
    logs: [
      {
        id: 3,
        reason: 'July PO close',
        affected_document_count: 0,
        changed_at: '2026-08-02T17:00:00Z',
        procurement_period_lock_id: 1,
        from_status: 'open',
        to_status: 'locked',
        document_id: null,
        document_code: null,
        changed_by: 'Dawit Tadesse (Finance & Administration Director)'
      }
    ],
    state: 'active'
  },
  {
    id: 2,
    period_from: '2026-07-01',
    period_to: '2026-07-31',
    allows_backdated_receipt: true,
    locked_at: '2026-08-02T17:05:00Z',
    reopen_expires_at: '2026-08-16T18:00:00',
    notes:
      'Temporarily reopened for July GRN costing corrections (GRN-9880). Soft lock permits backdated receipts with mandatory override justification until auto-relock.',
    lock_type: 'soft',
    entity_id: 1,
    entity_name: 'Haleta Hospitality Group HQ',
    document_type_id: 'PGRN',
    document_type_label: 'PGRN — Goods Receipt Note (GRN)',
    accounting_period_id: 202607,
    accounting_period_label: 'July 2026 (Jul 1 – Jul 31, 2026)',
    accounting_period_gl_status: 'open',
    fiscal_year_id: 2026,
    fiscal_year_label: 'FY 2026 (2025/2026)',
    locked_by: 'Dawit Tadesse (Finance & Administration Director)',
    status: 'temporarily_reopened',
    open_documents_count: 3,
    affected_documents: ['GRN-9880', 'GRN-9884', 'GRN-9891'],
    logs: [
      {
        id: 2,
        reason: 'Correct mis-costed GRN-9880',
        affected_document_count: 3,
        affected_documents: ['GRN-9880', 'GRN-9884', 'GRN-9891'],
        changed_at: '2026-08-14T09:30:00Z',
        procurement_period_lock_id: 2,
        from_status: 'locked',
        to_status: 'temporarily_reopened',
        document_id: 9801,
        document_code: 'DOC-REOPEN-2026-014',
        changed_by: 'Dawit Tadesse (Finance & Administration Director)'
      },
      {
        id: 1,
        reason: 'July procurement close',
        affected_document_count: 1,
        affected_documents: ['GRN-9880'],
        changed_at: '2026-08-02T17:05:00Z',
        procurement_period_lock_id: 2,
        from_status: 'open',
        to_status: 'locked',
        document_id: null,
        document_code: null,
        changed_by: 'Dawit Tadesse (Finance & Administration Director)'
      }
    ],
    state: 'active'
  },
  {
    id: 3,
    period_from: '2026-06-01',
    period_to: '2026-06-30',
    allows_backdated_receipt: false,
    locked_at: '2026-07-05T18:00:00Z',
    reopen_expires_at: null,
    notes:
      'June 2026 fiscal period is permanently closed across all procurement document types following statutory GL close.',
    lock_type: 'hard',
    entity_id: 1,
    entity_name: 'Haleta Hospitality Group HQ',
    document_type_id: null,
    document_type_label: 'All Procurement Document Types',
    accounting_period_id: 202606,
    accounting_period_label: 'June 2026 (Jun 1 – Jun 30, 2026)',
    accounting_period_gl_status: 'closed',
    fiscal_year_id: 2026,
    fiscal_year_label: 'FY 2026 (2025/2026)',
    locked_by: 'Dawit Tadesse (Finance & Administration Director)',
    status: 'permanently_closed',
    open_documents_count: 0,
    logs: [
      {
        id: 4,
        reason: 'June GL close finalized — permanent procurement close across all document types.',
        affected_document_count: 0,
        changed_at: '2026-07-10T16:45:00Z',
        procurement_period_lock_id: 3,
        from_status: 'locked',
        to_status: 'permanently_closed',
        document_id: null,
        document_code: null,
        changed_by: 'Dawit Tadesse (Finance & Administration Director)'
      }
    ],
    state: 'active'
  },
  {
    id: 4,
    period_from: '2026-08-01',
    period_to: '2026-08-31',
    allows_backdated_receipt: false,
    locked_at: null,
    reopen_expires_at: null,
    notes: 'August 2026 Purchase Order window currently open for normal operations.',
    lock_type: 'hard',
    entity_id: 1,
    entity_name: 'Haleta Hospitality Group HQ',
    document_type_id: 'PO',
    document_type_label: 'PO — Purchase Order',
    accounting_period_id: 202608,
    accounting_period_label: 'August 2026 (Aug 1 – Aug 31, 2026)',
    accounting_period_gl_status: 'open',
    fiscal_year_id: 2026,
    fiscal_year_label: 'FY 2026 (2025/2026)',
    locked_by: null,
    status: 'open',
    open_documents_count: 7,
    affected_documents: [
      'PO-2026-0455',
      'PO-2026-0468',
      'PO-2026-0474',
      'PO-2026-0481',
      'PO-2026-0489',
      'PO-2026-0492',
      'PO-2026-0501'
    ],
    logs: [],
    state: 'active'
  }
]);

// ─── Domain Engines: Uniqueness & Immutable Status Transitions ───

export function createProcurementPeriodLock(payload: {
  accountingPeriodId: number | null;
  fiscalYearId: number;
  documentTypeId: string | null;
  periodFrom: string;
  periodTo: string;
  lockType: PeriodLockType;
  allowsBackdatedReceipt: boolean;
  notes: string | null;
  editId?: number | null;
}): { ok: boolean; message: string; record?: ProcurementPeriodLockRecord } {
  if (!payload.periodFrom || !payload.periodTo) {
    return { ok: false, message: 'Period From and Period To dates are required.' };
  }
  if (payload.periodTo < payload.periodFrom) {
    return { ok: false, message: 'Period To must be on or after Period From.' };
  }

  // Enforce SQL UNIQUE (entity_id, document_type_id, period_from, period_to)
  const duplicate = procurementPeriodLocksStore.value.find(
    (l) =>
      l.id !== payload.editId &&
      l.entity_id === 1 &&
      (l.document_type_id || null) === (payload.documentTypeId || null) &&
      l.period_from === payload.periodFrom &&
      l.period_to === payload.periodTo
  );
  if (duplicate) {
    return {
      ok: false,
      message: `A period lock already exists for ${getDocumentTypeLabel(payload.documentTypeId)} covering ${payload.periodFrom} to ${payload.periodTo}.`
    };
  }

  const accPeriod = accountingPeriodCatalog.find((p) => p.id === payload.accountingPeriodId) || null;
  const fyOpt = fiscalYearOptions.find((f) => Number(f.value) === payload.fiscalYearId);

  if (payload.editId) {
    const existing = procurementPeriodLocksStore.value.find((l) => l.id === payload.editId);
    if (!existing) return { ok: false, message: 'Period lock not found.' };
    if (existing.status === 'permanently_closed') {
      return { ok: false, message: 'Permanently closed period locks cannot be modified.' };
    }
    existing.accounting_period_id = accPeriod ? accPeriod.id : null;
    existing.accounting_period_label = accPeriod ? accPeriod.label : null;
    existing.accounting_period_gl_status = accPeriod ? accPeriod.gl_status : 'open';
    existing.fiscal_year_id = payload.fiscalYearId;
    existing.fiscal_year_label = fyOpt ? fyOpt.label : `FY ${payload.fiscalYearId}`;
    existing.document_type_id = payload.documentTypeId || null;
    existing.document_type_label = getDocumentTypeLabel(payload.documentTypeId);
    existing.period_from = payload.periodFrom;
    existing.period_to = payload.periodTo;
    existing.lock_type = payload.lockType;
    existing.allows_backdated_receipt = payload.allowsBackdatedReceipt;
    if (existing.status === 'open' && accPeriod) {
      existing.open_documents_count = accPeriod.estimated_open_docs;
      existing.affected_documents = resolveAffectedDocumentNames(
        existing.document_type_id,
        accPeriod.estimated_open_docs
      );
    }
    existing.notes = payload.notes?.trim() || null;
    return { ok: true, message: 'Period lock updated.', record: existing };
  }

  const nextId =
    procurementPeriodLocksStore.value.reduce((max, item) => Math.max(max, item.id), 0) + 1;

  const newRecord: ProcurementPeriodLockRecord = {
    id: nextId,
    period_from: payload.periodFrom,
    period_to: payload.periodTo,
    allows_backdated_receipt: payload.allowsBackdatedReceipt,
    locked_at: null,
    reopen_expires_at: null,
    notes: payload.notes?.trim() || null,
    lock_type: payload.lockType,
    entity_id: 1,
    entity_name: 'Haleta Hospitality Group HQ',
    document_type_id: payload.documentTypeId || null,
    document_type_label: getDocumentTypeLabel(payload.documentTypeId),
    accounting_period_id: accPeriod ? accPeriod.id : null,
    accounting_period_label: accPeriod ? accPeriod.label : null,
    accounting_period_gl_status: accPeriod ? accPeriod.gl_status : 'open',
    fiscal_year_id: payload.fiscalYearId,
    fiscal_year_label: fyOpt ? fyOpt.label : `FY ${payload.fiscalYearId}`,
    locked_by: null,
    status: 'open',
    open_documents_count: accPeriod ? accPeriod.estimated_open_docs : 0,
    affected_documents: resolveAffectedDocumentNames(
      payload.documentTypeId || null,
      accPeriod ? accPeriod.estimated_open_docs : 0
    ),
    logs: [],
    state: 'active'
  };

  procurementPeriodLocksStore.value.unshift(newRecord);
  return { ok: true, message: `Period lock created for ${newRecord.document_type_label}.`, record: newRecord };
}

export function transitionPeriodLockStatus(payload: {
  lockId: number;
  toStatus: PeriodLockStatus;
  reason: string;
  reopenExpiresAt?: string | null;
  reopenDocumentId?: number | null;
  actor?: string;
}): { ok: boolean; message: string } {
  const lock = procurementPeriodLocksStore.value.find((l) => l.id === payload.lockId);
  if (!lock) return { ok: false, message: 'Period lock not found.' };
  if (lock.state !== 'active') {
    return { ok: false, message: 'Inactive period locks cannot transition status.' };
  }
  if (lock.status === 'permanently_closed') {
    return { ok: false, message: 'This period is permanently closed and cannot be reopened or altered.' };
  }

  const allowedTargets: Record<PeriodLockStatus, PeriodLockStatus[]> = {
    open: ['closing', 'locked'],
    closing: ['locked'],
    locked: ['temporarily_reopened', 'permanently_closed'],
    temporarily_reopened: ['locked'],
    permanently_closed: []
  };
  if (!allowedTargets[lock.status].includes(payload.toStatus)) {
    return {
      ok: false,
      message: `Cannot transition period lock directly from ${formatPeriodEnum(lock.status)} to ${formatPeriodEnum(payload.toStatus)}.`
    };
  }
  if (!payload.reason.trim()) {
    return { ok: false, message: 'A reason is required for every period lock status transition.' };
  }
  if (payload.toStatus === 'temporarily_reopened') {
    if (!payload.reopenExpiresAt) {
      return { ok: false, message: 'A time-boxed Reopen Expiry Date/Time is required to reopen a locked period.' };
    }
    const todayStr = new Date().toISOString().slice(0, 10);
    if (payload.reopenExpiresAt.slice(0, 10) < todayStr) {
      return { ok: false, message: 'Reopen expiry date cannot be in the past.' };
    }
  }

  const nowIso = new Date().toISOString();
  const actor = payload.actor || 'Dawit Tadesse (Finance & Administration Director)';
  const fromStatus = lock.status;
  const docOpt = reopenRequestDocumentOptions.find(
    (d) => d.value === String(payload.reopenDocumentId || '')
  );

  lock.status = payload.toStatus;
  if (payload.toStatus === 'locked' || payload.toStatus === 'permanently_closed') {
    lock.locked_at = nowIso;
    lock.locked_by = actor;
    lock.reopen_expires_at = null;
    if (payload.toStatus === 'permanently_closed') {
      lock.allows_backdated_receipt = false;
    }
  } else if (payload.toStatus === 'temporarily_reopened') {
    lock.reopen_expires_at = payload.reopenExpiresAt || null;
  }

  const affectedDocs = resolveAffectedDocumentNames(
    lock.document_type_id,
    lock.open_documents_count,
    lock.affected_documents
  );

  lock.logs.unshift({
    id: Date.now(),
    reason: payload.reason.trim(),
    affected_document_count: lock.open_documents_count,
    affected_documents: affectedDocs,
    changed_at: nowIso,
    procurement_period_lock_id: lock.id,
    from_status: fromStatus,
    to_status: payload.toStatus,
    document_id: payload.reopenDocumentId || null,
    document_code: docOpt ? docOpt.code : null,
    changed_by: actor
  });

  return {
    ok: true,
    message: `Period lock transitioned from ${formatPeriodEnum(fromStatus)} to ${formatPeriodEnum(payload.toStatus)}.`
  };
}

