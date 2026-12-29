import type { Router } from 'vue-router';
import { useStatusTransitionModal, type StatusTransitionOption } from '../../composables/useStatusTransitionModal';
import { useToast } from '../../composables/useToast';
import type { BadgeColor } from '../../components/common/ui/BaseBadge.vue';
import { appraisalStateColor, appraisalStateLabel, describeAppraisalEffect, type Appraisal, type AppraisalState } from './appraisalData';
import { calibrationStateColor, calibrationStateLabel, type AppraisalCalibration, type CalibrationState } from './appraisalCalibrationData';
import { evaluationStateColor, evaluationStateLabel, type EvaluationState, type ScorecardEvaluation } from './scorecardEvaluationData';
import {
  SPECIAL_CASE_TRANSITIONS,
  caseStateColor,
  caseStateLabel,
  getLateWriteBlocker,
  requestStateColor,
  requestStateLabel,
  type EvaluationExtensionRequest,
  type PerformanceSpecialCase,
  type SpecialCaseState
} from './evaluationExceptionData';
import { signatureStatus, type AnnualAppraisalSummary } from './annualSummaryData';
import { recordPmsActivityChange } from './pmsActivityLogData';

interface DirectMove {
  reasonLabel?: string;
  apply: (reason: string) => void;
}

interface StatusMenuConfig<S extends string> {
  entityType: string;
  code: string;
  current: S;
  label: (state: S) => string;
  color: (state: S) => BadgeColor;
  /** Moves the list can make itself. */
  direct?: Partial<Record<S, DirectMove>>;
  /** Moves that need a signature, a score or a decision note, so they are made on the record page. */
  onPage?: S[];
  openPage: () => void;
}

function openMenu<S extends string>(config: StatusMenuConfig<S>) {
  const { current, label, color } = config;
  const direct: Partial<Record<S, DirectMove>> = config.direct ?? {};
  const directStates = Object.keys(direct) as S[];
  const onPage = config.onPage ?? [];
  if (directStates.length === 0 && onPage.length === 0) {
    useToast().toast.info(`${config.code} is ${label(current)}. Its status is final.`);
    return;
  }
  const option = (value: S): StatusTransitionOption => ({ value, label: label(value), color: color(value) });
  useStatusTransitionModal().openStatusModal({
    entityType: config.entityType,
    entityName: config.code,
    current,
    currentLabel: label(current),
    currentColor: color(current),
    options: [
      option(current),
      ...directStates.map((value) => ({
        ...option(value),
        requiresReason: Boolean(direct[value]?.reasonLabel),
        reasonLabel: direct[value]?.reasonLabel
      })),
      ...onPage.map((value) => ({ ...option(value), openPage: config.openPage }))
    ],
    onApply: (next, reason) => direct[next as S]?.apply(reason)
  });
}

export function openCalibrationStatusMenu(calibration: AppraisalCalibration, router: Router) {
  const current = calibration.calibration_state_lookup_value_id;
  const onPage: Record<CalibrationState, CalibrationState[]> = {
    draft: [],
    in_session: ['justified', 'approved'],
    justified: ['approved'],
    approved: []
  };
  openMenu<CalibrationState>({
    entityType: 'Calibration Session',
    code: calibration.code,
    current,
    label: calibrationStateLabel,
    color: calibrationStateColor,
    direct: current === 'draft'
      ? {
          in_session: {
            apply: () => {
              calibration.calibration_state_lookup_value_id = 'in_session';
              recordPmsActivityChange({
                entityKind: 'appraisal_calibration',
                recordId: calibration.id,
                action: `started calibration session ${calibration.code}`,
                category: 'status'
              });
            }
          }
        }
      : {},
    onPage: onPage[current],
    openPage: () => router.push(`/pms/calibrations/${calibration.id}`)
  });
}

export function openAppraisalStatusMenu(appraisal: Appraisal, router: Router) {
  const current = appraisal.appraisal_state_lookup_value_id;
  const onPage: Record<AppraisalState, AppraisalState[]> = {
    not_started: ['supervisor_review'],
    self_review: ['supervisor_review'],
    team_review: ['supervisor_review'],
    supervisor_review: ['awaiting_acknowledgment'],
    calibration: ['awaiting_acknowledgment'],
    awaiting_acknowledgment: ['acknowledged', 'disputed'],
    acknowledged: ['completed'],
    disputed: ['supervisor_review'],
    completed: []
  };
  openMenu<AppraisalState>({
    entityType: 'Appraisal',
    code: appraisal.code,
    current,
    label: appraisalStateLabel,
    color: appraisalStateColor,
    direct: current === 'not_started'
      ? {
          self_review: {
            apply: () => {
              const blocker = getLateWriteBlocker(appraisal.performance_period_id, appraisal.organization_unit_id, appraisal.employee_id);
              if (blocker) {
                useToast().toast.error('Evaluation Window Closed', blocker);
                return;
              }
              appraisal.appraisal_state_lookup_value_id = 'self_review';
              recordPmsActivityChange({
                entityKind: 'appraisal',
                recordId: appraisal.id,
                action: `started self review on ${appraisal.code}`,
                category: 'status'
              });
            }
          }
        }
      : {},
    onPage: onPage[current],
    openPage: () => router.push(`/pms/appraisals/${appraisal.id}`)
  });
}

export function openEvaluationStatusMenu(evaluation: ScorecardEvaluation, router: Router) {
  const current = evaluation.evaluation_state_lookup_value_id;
  const isImported = Boolean(evaluation.legacy_import_batch_id);
  const onPage: Record<EvaluationState, EvaluationState[]> = {
    draft: ['computed'],
    computed: ['verified'],
    under_review: ['verified'],
    verified: ['approved'],
    approved: [],
    reopened: ['verified']
  };
  const canReopen = !isImported && !['draft', 'reopened'].includes(current);
  openMenu<EvaluationState>({
    entityType: 'Scorecard Evaluation',
    code: evaluation.code,
    current,
    label: evaluationStateLabel,
    color: evaluationStateColor,
    direct: canReopen
      ? {
          reopened: {
            reasonLabel: 'Reopen Reason',
            apply: (reason) => {
              evaluation.evaluation_state_lookup_value_id = 'reopened';
              recordPmsActivityChange({
                entityKind: 'scorecard_evaluation',
                recordId: evaluation.id,
                action: `reopened ${evaluation.code}. Reason: ${reason}`,
                category: 'status'
              });
            }
          }
        }
      : {},
    onPage: isImported ? [] : onPage[current],
    openPage: () => router.push(`/pms/scorecard-evaluations/${evaluation.id}`)
  });
}

/** The special case page finds the withdrawal reason by this wording. */
export const WITHDRAW_LOG_PREFIX = 'withdrew applied case';

export function openCaseStatusMenu(specialCase: PerformanceSpecialCase, router: Router) {
  const current = specialCase.case_state_lookup_value_id;
  const allowed = SPECIAL_CASE_TRANSITIONS[current];
  const direct: Partial<Record<SpecialCaseState, DirectMove>> = {};
  if (allowed.includes('evidence_pending')) {
    direct.evidence_pending = {
      apply: () => {
        specialCase.case_state_lookup_value_id = 'evidence_pending';
        recordPmsActivityChange({
          entityKind: 'special_case',
          recordId: specialCase.id,
          action: `marked case ${caseStateLabel('evidence_pending')}`,
          category: 'status'
        });
      }
    };
  }
  if (allowed.includes('cancelled')) {
    direct.cancelled = {
      reasonLabel: 'Withdrawal Reason',
      apply: (reason) => {
        specialCase.case_state_lookup_value_id = 'cancelled';
        recordPmsActivityChange({
          entityKind: 'special_case',
          recordId: specialCase.id,
          action: `${WITHDRAW_LOG_PREFIX} ${specialCase.code}. Reason: ${reason.replace(/\s+/g, ' ')}`,
          category: 'status'
        });
        const effect = describeAppraisalEffect(specialCase.employee_id, specialCase.performance_period_id);
        useToast().toast.warning('Case Withdrawn', `${specialCase.code} is now Cancelled.${effect ? ` ${effect}` : ''}`);
      }
    };
  }
  openMenu<SpecialCaseState>({
    entityType: 'Special Case',
    code: specialCase.code,
    current,
    label: caseStateLabel,
    color: caseStateColor,
    direct,
    onPage: allowed.filter((state) => state === 'applied' || state === 'rejected'),
    openPage: () => router.push(`/pms/evaluation-exceptions/special-cases/${specialCase.id}`)
  });
}

export function openExtensionStatusMenu(request: EvaluationExtensionRequest, router: Router) {
  const current = request.request_state_lookup_value_id;
  openMenu({
    entityType: 'Extension Request',
    code: request.code,
    current,
    label: requestStateLabel,
    color: requestStateColor,
    onPage: current === 'submitted' ? ['approved', 'approved_with_penalty', 'rejected'] : [],
    openPage: () => router.push(`/pms/evaluation-exceptions/extension-requests/${request.id}`)
  });
}

/** Signature status is worked out from the two signatures, so both next steps are signed on the page. */
export function openSignatureStatusMenu(summary: AnnualAppraisalSummary, openPage: () => void) {
  const status = signatureStatus(summary);
  if (summary.approver_signed_at && summary.employee_signed_at) {
    useToast().toast.info(`${summary.code} is ${status.label}. Its status is final.`);
    return;
  }
  const next: StatusTransitionOption[] = [
    ...(summary.approver_signed_at
      ? []
      : [{ value: 'awaiting_employee', label: 'Awaiting Employee', color: 'indigo' as const, openPage }]),
    { value: 'signed', label: 'Dual-Signed', color: 'success', openPage }
  ];
  useStatusTransitionModal().openStatusModal({
    entityType: 'Annual Summary',
    entityName: summary.code,
    current: 'current',
    currentLabel: status.label,
    currentColor: status.color,
    options: [{ value: 'current', label: status.label, color: status.color }, ...next],
    onApply: () => {}
  });
}
