import { useRouter } from 'vue-router';
import { ArrowLeftRight, ArrowRight, Check, ClipboardList, Edit2, Eye, Flag, ListPlus, Target, Trash2, X } from 'lucide-vue-next';
import type { DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import { useToast } from '../../composables/useToast';
import { formatDisplayDate } from '../../utils/dateFormat';
import { useActivityStatus, type AskResult } from './useActivityStatus';
import { SIGNED_IN_EMPLOYEE_ID } from './scorecardData';
import {
  getActivityStateLabel,
  getActivityTargets,
  isEnteredByOthers,
  LOCKED_MOVE,
  lockedText,
  isOpenActivity,
  plannableScorecards,
  possibleActivityStates,
  reportableTarget,
  activityAchievement,
  reportedActual,
  resolveActivityOwnerLabel,
  scorecardActivitiesStore,
  type ActivityPrefill,
  type ActivityState,
  type ScorecardActivityRecord,
  type ScorecardActivityTargetRecord
} from './actionPlanData';

/** The Action Plan tab of a scorecard. */
export const scorecardPlanPath = (scorecardId: number): string => `/pms/scorecards/${scorecardId}?tab=plan`;

export function dueText(a: ScorecardActivityRecord): string {
  if (a.is_continuous) return 'Whole period';
  return a.due_date ? formatDisplayDate(a.due_date) : '—';
}

/** The reported result as plain text; a bar here reads as if it moved the status. */
export function resultText(a: ScorecardActivityRecord): string {
  if (a.target_value === null) return '—';
  const result = reportedActual(a.id);
  const target = a.target_value.toLocaleString();
  return result === null ? `None yet, target ${target}` : `${result.toLocaleString()} of ${target}`;
}

/** "38% of target met". Empty with no target or no result. Where less is better, a met target has no useful percent. */
export function targetMetText(percent: number | null, polarity: ScorecardActivityRecord['polarity']): string {
  if (percent === null) return '';
  if (percent >= 100 && polarity && polarity !== 'higher_is_better') return 'Target met';
  return `${Number(percent.toFixed(1)).toLocaleString()}% of target met`;
}

/** The same words for a whole activity. The real figure, also above 100%. */
export const activityMetText = (a: ScorecardActivityRecord): string =>
  targetMetText(activityAchievement(reportedActual(a.id), a.target_value, a.polarity), a.polarity);

/** The popups each action opens; `ActivityPopups` provides them. */
interface ActivityOpeners {
  view: (a: ScorecardActivityRecord) => void;
  create: (prefill: ActivityPrefill) => void;
  edit: (a: ScorecardActivityRecord, tab?: 'targets') => void;
  carry: (a: ScorecardActivityRecord) => void;
  report: (a: ScorecardActivityRecord, target: ScorecardActivityTargetRecord) => void;
  /** Opens the activity at its evidence. */
  attachEvidence?: (a: ScorecardActivityRecord) => void;
  askResult: AskResult;
}

/** One set of actions for the Action Plans list, the activity popup and the scorecard's Action Plan tab. */
export function useActivityActions(openers: ActivityOpeners) {
  const router = useRouter();
  const { toast } = useToast();
  const { confirmDelete, confirmActivate, confirmDeactivate } = useConfirmDelete();
  const { openActivityStatus } = useActivityStatus(openers.askResult, openers.attachEvidence);

  const createStep = (a: ScorecardActivityRecord) =>
    openers.create({
      scorecardId: a.scorecard_id,
      group: a.activity_group,
      parentId: a.id,
      objectiveId: a.scorecard_objective_id ?? undefined,
      initiativeId: a.strategic_initiative_id ?? undefined
    });

  function report(a: ScorecardActivityRecord) {
    const target = reportableTarget(a);
    if (target) openers.report(a, target);
  }

  const changeStatus = (a: ScorecardActivityRecord, to?: ActivityState, anchorEl?: HTMLElement | null) => {
    if (possibleActivityStates(a).length) openActivityStatus(a, () => openers.carry(a), to, anchorEl);
  };

  async function toggleState(a: ScorecardActivityRecord) {
    const target = { entityType: 'Activity', entityName: a.name };
    const ok = a.state === 'active' ? await confirmDeactivate(target) : await confirmActivate(target);
    if (!ok) return;
    a.state = a.state === 'active' ? 'inactive' : 'active';
    toast.success(`${a.name} is now ${a.state === 'active' ? 'Active' : 'Inactive'}.`);
  }

  /** Only planned work without results, steps or links to other plans can go. */
  function deleteBlocker(a: ScorecardActivityRecord): string {
    if (a.activity_state !== 'planned') return 'Only planned activities can be deleted.';
    if (getActivityTargets(a.id).some((t) => t.actual_value !== null || t.locked_at)) return 'It already has results.';
    return scorecardActivitiesStore.value.some((x) =>
      [x.parent_id, x.parent_scorecard_activity_id, x.carried_from_activity_id].includes(a.id)
    )
      ? 'Other activities are linked to it.'
      : '';
  }

  const closedText = (a: ScorecardActivityRecord): string =>
    a.state === 'inactive' ? 'This activity is inactive.' : `This activity is ${getActivityStateLabel(a.activity_state)}.`;

  async function deleteActivity(a: ScorecardActivityRecord) {
    if (!(await confirmDelete({ entityType: 'Activity', entityName: a.name }))) return;
    scorecardActivitiesStore.value = scorecardActivitiesStore.value.filter((x) => x.id !== a.id);
    toast.success('Activity deleted.');
  }

  const rowMenu = (a: ScorecardActivityRecord, options: { scorecardLink?: boolean; status?: boolean } = {}): DropdownMenuItem[] => {
    const open = isOpenActivity(a);
    const canPlan = plannableScorecards().some((s) => s.id === a.scorecard_id);
    return [
      { key: 'view', label: 'View', icon: Eye, onClick: () => openers.view(a) },
      ...(options.scorecardLink
        ? [{ key: 'scorecard', label: 'View Scorecard', icon: ClipboardList, onClick: () => router.push(scorecardPlanPath(a.scorecard_id)) }]
        : []),
      {
        key: 'edit',
        label: 'Edit',
        icon: Edit2,
        disabled: !open,
        disabledReason: closedText(a),
        onClick: () => openers.edit(a)
      },
      getActivityTargets(a.id).length
        ? { key: 'report', label: 'Report', icon: Flag, disabled: !reportableTarget(a) || isEnteredByOthers(a, SIGNED_IN_EMPLOYEE_ID), disabledReason: isEnteredByOthers(a, SIGNED_IN_EMPLOYEE_ID) ? `${resolveActivityOwnerLabel(a)} enters this result.` : open ? 'No result can be entered now.' : closedText(a), onClick: () => report(a) }
        : {
            key: 'targets',
            label: 'Add Targets',
            icon: Target,
            disabled: !open,
            disabledReason: closedText(a),
            onClick: () => openers.edit(a, 'targets')
          },
      ...(options.status
        ? [{ key: 'status', label: 'Change Status', icon: ArrowLeftRight, disabled: !possibleActivityStates(a).length, disabledReason: lockedText(a) ? LOCKED_MOVE : a.state === 'active' ? 'It continues on a later scorecard.' : closedText(a), onClick: () => changeStatus(a) }]
        : []),
      { key: 'step', label: 'Create Step', icon: ListPlus, disabled: !open || !canPlan, disabledReason: open ? 'This scorecard is closed.' : closedText(a), onClick: () => createStep(a) },
      {
        key: 'carry',
        label: 'Carry Over',
        icon: ArrowRight,
        disabled: !open,
        disabledReason: closedText(a),
        onClick: () => openers.carry(a)
      },
      { key: 'divider', divider: true },
      {
        key: 'state',
        label: a.state === 'active' ? 'Deactivate' : 'Activate',
        icon: a.state === 'active' ? X : Check,
        onClick: () => toggleState(a)
      },
      {
        key: 'delete',
        label: 'Delete',
        icon: Trash2,
        destructive: true,
        disabled: Boolean(deleteBlocker(a)),
        disabledReason: deleteBlocker(a),
        onClick: () => deleteActivity(a)
      }
    ];
  };

  return { report, changeStatus, rowMenu };
}
