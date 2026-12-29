import { useStatusTransitionModal } from '../../composables/useStatusTransitionModal';
import { useToast } from '../../composables/useToast';
import { SIGNED_IN_EMPLOYEE_ID } from './scorecardData';
import {
  changeActivityState,
  doneBlocker,
  getActivityStateColor,
  getActivityStateLabel,
  isEnteredByOthers,
  waitingForEvidence,
  possibleActivityStates,
  reportableTarget,
  type ActivityState,
  type ScorecardActivityRecord,
  type ScorecardActivityTargetRecord
} from './actionPlanData';

/** Asks for the result of a target; `then` runs after Save or Skip, and closing the popup leaves the status as it was. */
export type AskResult = (act: ScorecardActivityRecord, target: ScorecardActivityTargetRecord, then: () => void) => void;

/** The one status popup for activities: every status it can move to, with the same reasons everywhere. */
export function useActivityStatus(askResult?: AskResult, attachEvidence?: (act: ScorecardActivityRecord) => void) {
  const { openStatusModal } = useStatusTransitionModal();
  const { toast } = useToast();

  /**
   * Carrying over needs a later scorecard, so `carryOver` opens its own popup.
   * With `to` (a card dropped on a status) the move is made at once, and the popup opens only to ask for a reason.
   */
  function openActivityStatus(act: ScorecardActivityRecord, carryOver: () => void, to?: ActivityState, anchorEl?: HTMLElement | null) {
    const options = possibleActivityStates(act).map((value) => {
      const label = getActivityStateLabel(value);
      const blocked = value === 'done' ? doneBlocker(act) : '';
      return {
        value,
        label,
        color: getActivityStateColor(value),
        disabled: Boolean(blocked),
        description: blocked || undefined,
        requiresReason: value === 'delayed' || value === 'dropped',
        reasonLabel: `${label} Reason`,
        openPage: value === 'carried_over' ? carryOver : undefined
      };
    });
    const move = (next: string, reason: string) => {
      const refused = changeActivityState(act, next as ActivityState, reason);
      if (refused) toast.warning(refused);
      else toast.success(`${act.name} is now ${getActivityStateLabel(act.activity_state)}.`);
    };

    // Finished work without its result would show Done beside an empty progress bar
    const apply = (next: string, reason: string) => {
      // Someone who only supports or checks the work is not asked for its result
      const target = next === 'done' && !isEnteredByOthers(act, SIGNED_IN_EMPLOYEE_ID) ? reportableTarget(act) : undefined;
      if (askResult && target?.actual_value === null) askResult(act, target, () => move(next, reason));
      else move(next, reason);
    };

    const chosen = options.find((o) => o.value === to);
    if (to && !chosen) return;
    // Only missing evidence blocks a move, so the message leads to where the document is attached
    if (chosen?.disabled) {
      if (isEnteredByOthers(act, SIGNED_IN_EMPLOYEE_ID)) {
        toast.warning('Waiting for Evidence', waitingForEvidence(act));
        return;
      }
      toast.warning('Attach Evidence First', `${act.name} needs a document before it can be Done.`, {
        duration: 8000,
        ...(attachEvidence && { actionLabel: 'Attach Document', onAction: () => attachEvidence(act) })
      });
      return;
    }
    if (chosen?.openPage) return chosen.openPage();
    if (chosen && !chosen.requiresReason) return apply(chosen.value, '');

    openStatusModal({
      entityType: 'Activity',
      entityName: act.name,
      current: act.activity_state,
      currentLabel: getActivityStateLabel(act.activity_state),
      currentColor: getActivityStateColor(act.activity_state),
      options,
      chosen: chosen?.value,
      anchorEl,
      onApply: apply
    });
  }

  return { openActivityStatus };
}
