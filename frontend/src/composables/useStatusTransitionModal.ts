import { reactive } from 'vue';
import type { BadgeColor } from '../components/common/ui/BaseBadge.vue';
import { useToast } from './useToast';

export type TransitionPresetKey =
  | 'state'
  | 'approval'
  | 'movement'
  | 'leave'
  | 'supplier_eligibility'
  | 'period'
  | 'sourcing'
  | 'purchase_order'
  | 'verification'
  | 'governance';

export interface StatusTransitionOption {
  value: string;
  label: string;
  color: BadgeColor;
  description?: string;
  requiresReason?: boolean;
  reasonLabel?: string;
  reasonPlaceholder?: string;
  disabled?: boolean;
  /** The move is made on the record page: choosing it opens that page instead of changing the status. */
  openPage?: () => void;
}

export interface OpenStateModalConfig {
  entityType: string;
  entityName: string;
  current: string;
  title?: string;
  inactiveRequiresReason?: boolean;
  onApply: (nextState: 'active' | 'inactive', reason: string) => void | Promise<void>;
}

export interface OpenStatusModalConfig {
  entityType: string;
  entityName: string;
  current: string;
  currentLabel?: string;
  currentColor?: BadgeColor;
  preset?: TransitionPresetKey;
  options?: StatusTransitionOption[];
  /** The status is already picked (a card dropped on it), so the popup only asks for its reason. */
  chosen?: string;
  onApply: (nextStatus: string, reason: string) => void | Promise<void>;
}

export const STATUS_TRANSITION_PRESETS: Record<TransitionPresetKey, StatusTransitionOption[]> = {
  state: [
    {
      value: 'active',
      label: 'Active',
      color: 'success',
      description: 'Enabled for live operations',
      requiresReason: false
    },
    {
      value: 'inactive',
      label: 'Inactive',
      color: 'gray',
      description: 'Disabled from active workflows',
      requiresReason: false
    }
  ],
  approval: [
    { value: 'draft', label: 'Draft', color: 'gray', description: 'Editable working draft' },
    { value: 'submitted', label: 'Submitted', color: 'blue', description: 'Send into approval queue' },
    { value: 'under_review', label: 'Under Review', color: 'indigo', description: 'Mark under committee review' },
    { value: 'approved', label: 'Approved', color: 'success', description: 'Endorse & clear for execution' },
    {
      value: 'returned',
      label: 'Returned',
      color: 'warning',
      description: 'Send back for correction',
      requiresReason: true,
      reasonLabel: 'Return Reason'
    },
    {
      value: 'rejected',
      label: 'Rejected',
      color: 'error',
      description: 'Decline request permanently',
      requiresReason: true,
      reasonLabel: 'Rejection Reason'
    },
    {
      value: 'cancelled',
      label: 'Cancelled',
      color: 'error',
      description: 'Cancel and close document',
      requiresReason: true,
      reasonLabel: 'Cancellation Reason'
    }
  ],
  movement: [
    { value: 'pending', label: 'Pending', color: 'warning', description: 'Awaiting HR endorsement' },
    { value: 'approved', label: 'Approved', color: 'success', description: 'Ready to effect on payroll' },
    { value: 'effected', label: 'Effected', color: 'indigo', description: 'Synced into employee master' },
    {
      value: 'rejected',
      label: 'Rejected',
      color: 'error',
      description: 'Decline movement request',
      requiresReason: true,
      reasonLabel: 'Rejection Reason'
    }
  ],
  leave: [
    { value: 'pending', label: 'Pending', color: 'warning', description: 'Awaiting supervisor review' },
    { value: 'approved', label: 'Approved', color: 'success', description: 'Approve leave request' },
    {
      value: 'rejected',
      label: 'Rejected',
      color: 'error',
      description: 'Decline leave request',
      requiresReason: true,
      reasonLabel: 'Rejection Reason'
    },
    {
      value: 'cancelled',
      label: 'Cancelled',
      color: 'error',
      description: 'Withdraw / cancel leave',
      requiresReason: true,
      reasonLabel: 'Cancellation Reason'
    }
  ],
  supplier_eligibility: [
    { value: 'active', label: 'Active', color: 'success', description: 'Cleared for RFQs & awards' },
    { value: 'pending', label: 'Pending', color: 'warning', description: 'Awaiting clearance' },
    { value: 'reinstated', label: 'Reinstated', color: 'success', description: 'Cleared again after suspension' },
    {
      value: 'suspended',
      label: 'Suspended',
      color: 'warning',
      description: 'Temporarily bar from tenders',
      requiresReason: true,
      reasonLabel: 'Suspension Reason'
    },
    {
      value: 'blacklisted',
      label: 'Blacklisted',
      color: 'error',
      description: 'Bar from all procurement',
      requiresReason: true,
      reasonLabel: 'Blacklisting Reason'
    }
  ],
  period: [
    { value: 'planned', label: 'Planned', color: 'blue', description: 'Scheduled upcoming period' },
    { value: 'active', label: 'Active', color: 'success', description: 'Open for ongoing execution' },
    { value: 'evaluation', label: 'Evaluation', color: 'indigo', description: 'Open for scoring & reviews' },
    {
      value: 'closed',
      label: 'Closed',
      color: 'gray',
      description: 'Lock period snapshot',
      requiresReason: true,
      reasonLabel: 'Closing Summary'
    }
  ],
  sourcing: [
    { value: 'draft', label: 'Draft', color: 'gray', description: 'Event setup in progress' },
    { value: 'issued', label: 'Issued / Open', color: 'blue', description: 'Open for supplier bids' },
    { value: 'under_evaluation', label: 'Under Evaluation', color: 'indigo', description: 'Opening & scoring bids' },
    { value: 'awarded', label: 'Awarded', color: 'success', description: 'Award finalized' },
    { value: 'closed', label: 'Closed', color: 'gray', description: 'Bidding closed' },
    {
      value: 'cancelled',
      label: 'Cancelled',
      color: 'error',
      description: 'Cancel sourcing event',
      requiresReason: true,
      reasonLabel: 'Cancellation Reason'
    }
  ],
  purchase_order: [
    { value: 'draft', label: 'Draft', color: 'gray', description: 'Order draft' },
    { value: 'approved', label: 'Approved', color: 'success', description: 'Approved for supplier issue' },
    { value: 'issued', label: 'Issued', color: 'blue', description: 'Dispatched to supplier' },
    { value: 'received', label: 'Received', color: 'success', description: 'Goods fully received' },
    { value: 'closed', label: 'Closed', color: 'gray', description: 'Order closed' },
    {
      value: 'cancelled',
      label: 'Cancelled',
      color: 'error',
      description: 'Cancel purchase order',
      requiresReason: true,
      reasonLabel: 'Cancellation Reason'
    }
  ],
  verification: [
    { value: 'draft', label: 'Draft', color: 'gray', description: 'Saved as draft' },
    { value: 'submitted', label: 'Submitted', color: 'blue', description: 'Submitted for verification' },
    { value: 'verified', label: 'Verified', color: 'success', description: 'Verified & accepted' },
    {
      value: 'returned',
      label: 'Returned',
      color: 'warning',
      description: 'Return for correction',
      requiresReason: true,
      reasonLabel: 'Return Note'
    },
    {
      value: 'rejected',
      label: 'Rejected',
      color: 'error',
      description: 'Reject submission',
      requiresReason: true,
      reasonLabel: 'Rejection Reason'
    }
  ],
  governance: [
    {
      value: 'acceptForAll',
      label: 'Approved for All',
      color: 'success',
      description: 'Adopt across all entities in the tenant'
    },
    {
      value: 'acceptForThis',
      label: 'Approved for This',
      color: 'primary',
      description: 'Adopt only within the owning entity'
    },
    {
      value: 'pending',
      label: 'Pending Approval',
      color: 'warning',
      description: 'Hold for governance committee review'
    },
    {
      value: 'reject',
      label: 'Rejected',
      color: 'error',
      description: 'Decline adoption of this catalog record',
      requiresReason: true,
      reasonLabel: 'Rejection Reason'
    }
  ]
};

export interface AnchorRect {
  top: number;
  left: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

let lastCapturedBadgeEl: HTMLElement | null = null;

export function captureStatusMenuAnchor(el: HTMLElement | null) {
  lastCapturedBadgeEl = el;
}

function resolveAnchorRect(explicitEl?: HTMLElement | null): AnchorRect | null {
  const target =
    explicitEl ||
    (lastCapturedBadgeEl && lastCapturedBadgeEl.isConnected ? lastCapturedBadgeEl : null) ||
    (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement && document.activeElement.classList.contains('qmt-badge')
      ? document.activeElement
      : null);
  lastCapturedBadgeEl = null;
  if (!target) return null;
  const rect = target.getBoundingClientRect();
  return {
    top: rect.top,
    left: rect.left,
    right: rect.right,
    bottom: rect.bottom,
    width: rect.width,
    height: rect.height
  };
}

export const statusTransitionModalState = reactive<{
  show: boolean;
  kind: 'status' | 'state';
  entityType: string;
  entityName: string;
  currentValue: string;
  currentLabel: string;
  currentColor: BadgeColor;
  anchorRect: AnchorRect | null;
  options: StatusTransitionOption[];
  selectedValue: string;
  reasonOnly: boolean;
  reason: string;
  reasonError: string;
  isSubmitting: boolean;
  onApply: ((nextValue: string, reason: string) => void | Promise<void>) | null;
}>({
  show: false,
  kind: 'status',
  entityType: '',
  entityName: '',
  currentValue: '',
  currentLabel: '',
  currentColor: 'gray',
  anchorRect: null,
  options: [],
  selectedValue: '',
  reasonOnly: false,
  reason: '',
  reasonError: '',
  isSubmitting: false,
  onApply: null
});

const formatFallbackLabel = (val: string) =>
  (val || '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());

export function openStateModal(config: OpenStateModalConfig & { anchorEl?: HTMLElement | null }) {
  const isAct = config.current === 'active';
  const opts: StatusTransitionOption[] = STATUS_TRANSITION_PRESETS.state.map((o) =>
    o.value === 'inactive' && config.inactiveRequiresReason
      ? { ...o, requiresReason: true, reasonLabel: 'Deactivation Reason' }
      : { ...o }
  );

  statusTransitionModalState.kind = 'state';
  statusTransitionModalState.entityType = config.entityType;
  statusTransitionModalState.entityName = config.entityName;
  statusTransitionModalState.currentValue = config.current;
  statusTransitionModalState.currentLabel = isAct ? 'Active' : 'Inactive';
  statusTransitionModalState.currentColor = isAct ? 'success' : 'gray';
  statusTransitionModalState.anchorRect = resolveAnchorRect(config.anchorEl);
  statusTransitionModalState.options = opts;
  statusTransitionModalState.selectedValue = '';
  statusTransitionModalState.reasonOnly = false;
  statusTransitionModalState.reason = '';
  statusTransitionModalState.reasonError = '';
  statusTransitionModalState.isSubmitting = false;
  statusTransitionModalState.onApply = (next, reason) =>
    config.onApply(next as 'active' | 'inactive', reason);
  statusTransitionModalState.show = true;
}

export function openStatusModal(config: OpenStatusModalConfig & { anchorEl?: HTMLElement | null }) {
  const baseOptions =
    config.options && config.options.length > 0
      ? config.options
      : STATUS_TRANSITION_PRESETS[config.preset || 'approval'];

  const matchedCurrent = baseOptions.find((o) => o.value === config.current);

  statusTransitionModalState.kind = 'status';
  statusTransitionModalState.entityType = config.entityType;
  statusTransitionModalState.entityName = config.entityName;
  statusTransitionModalState.currentValue = config.current;
  statusTransitionModalState.currentLabel =
    config.currentLabel || matchedCurrent?.label || formatFallbackLabel(config.current);
  statusTransitionModalState.currentColor = config.currentColor || matchedCurrent?.color || 'primary';
  statusTransitionModalState.anchorRect = resolveAnchorRect(config.anchorEl);
  statusTransitionModalState.options = baseOptions;
  statusTransitionModalState.selectedValue = config.chosen ?? '';
  statusTransitionModalState.reasonOnly = Boolean(config.chosen);
  statusTransitionModalState.reason = '';
  statusTransitionModalState.reasonError = '';
  statusTransitionModalState.isSubmitting = false;
  statusTransitionModalState.onApply = config.onApply;
  statusTransitionModalState.show = true;
}

export function closeStatusTransitionModal() {
  statusTransitionModalState.show = false;
  statusTransitionModalState.anchorRect = null;
  statusTransitionModalState.selectedValue = '';
  statusTransitionModalState.reason = '';
  statusTransitionModalState.reasonError = '';
  statusTransitionModalState.isSubmitting = false;
  statusTransitionModalState.onApply = null;
}

export async function selectTransitionOption(option: StatusTransitionOption) {
  if (option.disabled || option.value === statusTransitionModalState.currentValue) return;

  if (option.openPage) {
    closeStatusTransitionModal();
    option.openPage();
    return;
  }

  if (option.requiresReason) {
    statusTransitionModalState.selectedValue = option.value;
    statusTransitionModalState.reasonError = '';
    return;
  }

  await applySelectedTransition(option);
}

export async function applySelectedTransition(explicitOption?: StatusTransitionOption) {
  const target =
    explicitOption ||
    statusTransitionModalState.options.find(
      (o) => o.value === statusTransitionModalState.selectedValue
    );
  if (!target) return;

  const trimmedReason = statusTransitionModalState.reason.trim();
  if (target.requiresReason && !trimmedReason) {
    statusTransitionModalState.reasonError = `${target.reasonLabel || 'Description'} is required.`;
    return;
  }

  statusTransitionModalState.isSubmitting = true;
  try {
    const { toast, toasts } = useToast();
    const prevLastId = toasts.value[toasts.value.length - 1]?.id;
    if (statusTransitionModalState.onApply) {
      await statusTransitionModalState.onApply(target.value, trimmedReason);
    }
    const nextLastId = toasts.value[toasts.value.length - 1]?.id;
    if (nextLastId === prevLastId) {
      const prefix = statusTransitionModalState.entityName || statusTransitionModalState.entityType || 'Record';
      toast.success(`${prefix} updated to ${target.label}.`);
    }
    closeStatusTransitionModal();
  } finally {
    statusTransitionModalState.isSubmitting = false;
  }
}

export function useStatusTransitionModal() {
  return {
    state: statusTransitionModalState,
    openStateModal,
    openStatusModal,
    closeStatusTransitionModal,
    selectTransitionOption,
    applySelectedTransition
  };
}
