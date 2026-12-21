import { ref } from 'vue';
import type { BadgeColor } from '../components/common/ui/BaseBadge.vue';

export type ConfirmModalTone = 'error' | 'success' | 'warning' | 'info' | 'primary';
export type ConfirmModalMode = 'delete' | 'deactivate' | 'activate' | 'custom';

export interface ConfirmStatusTransition {
  fromLabel: string;
  fromColor: BadgeColor;
  toLabel: string;
  toColor: BadgeColor;
}

export interface ConfirmDeleteOptions {
  /** Semantic action preset mapped directly to Figma: delete (10178:13344), deactivate (10178:13400), activate (10178:13447). */
  mode?: ConfirmModalMode;
  /** Heading displayed next to the semantic icon. */
  title?: string;
  /** What the target record is (e.g. "Procurement Unit", "Procurement Plans"). Shown on line 1 of the summary card. */
  entityType?: string;
  /** Specific name / identifier / summary of the target (e.g. "Central Goods Unit (PU-01)" or "3 selected plans"). Shown on line 2 of the summary card. */
  entityName?: string;
  /** Optional custom description text. When omitted, generates the standard Figma sentence for the active mode. */
  message?: string;
  /** Optional item count used to choose singular vs. plural wording automatically. */
  count?: number;
  /** Visual confirmation tone mapped to QMT semantic tokens. */
  tone?: ConfirmModalTone;
  /** Optional before → after status pill transition displayed on the right side of the summary card. */
  statusTransition?: ConfirmStatusTransition | null;
  /** Primary confirm button label. */
  confirmLabel?: string;
  /** Secondary cancel button label. Defaults to "Cancel". */
  cancelLabel?: string;
}

interface ConfirmDeleteState {
  show: boolean;
  mode: ConfirmModalMode;
  title: string;
  entityType: string;
  entityName: string;
  message: string;
  count: number;
  tone: ConfirmModalTone;
  statusTransition: ConfirmStatusTransition | null;
  confirmLabel: string;
  cancelLabel: string;
}

export const DEACTIVATE_TRANSITION: ConfirmStatusTransition = {
  fromLabel: 'Active',
  fromColor: 'success',
  toLabel: 'Inactive',
  toColor: 'gray'
};

export const ACTIVATE_TRANSITION: ConfirmStatusTransition = {
  fromLabel: 'Inactive',
  fromColor: 'gray',
  toLabel: 'Active',
  toColor: 'success'
};

const state = ref<ConfirmDeleteState>({
  show: false,
  mode: 'delete',
  title: 'Confirm deletion?',
  entityType: '',
  entityName: '',
  message: '',
  count: 1,
  tone: 'error',
  statusTransition: null,
  confirmLabel: 'Delete',
  cancelLabel: 'Cancel'
});

let pendingResolver: ((confirmed: boolean) => void) | null = null;

const resolvePending = (confirmed: boolean) => {
  state.value.show = false;
  const resolver = pendingResolver;
  pendingResolver = null;
  if (resolver) resolver(confirmed);
};

const defaultTitleFor = (mode: ConfirmModalMode, tone: ConfirmModalTone): string => {
  if (mode === 'delete') return 'Confirm deletion?';
  if (mode === 'deactivate') return 'Confirm deactivation?';
  if (mode === 'activate') return 'Confirm activation?';
  return tone === 'error' ? 'Confirm deletion?' : 'Confirm action?';
};

const defaultConfirmLabelFor = (mode: ConfirmModalMode, tone: ConfirmModalTone): string => {
  if (mode === 'delete') return 'Delete';
  if (mode === 'deactivate') return 'Deactivate';
  if (mode === 'activate') return 'Activate';
  return tone === 'error' ? 'Delete' : 'Confirm';
};

const defaultTransitionFor = (mode: ConfirmModalMode): ConfirmStatusTransition | null => {
  if (mode === 'deactivate') return DEACTIVATE_TRANSITION;
  if (mode === 'activate') return ACTIVATE_TRANSITION;
  return null;
};

export const useConfirmDelete = () => {
  const confirmAction = (options: ConfirmDeleteOptions): Promise<boolean> => {
    if (pendingResolver) {
      pendingResolver(false);
      pendingResolver = null;
    }
    const mode: ConfirmModalMode = options.mode ?? 'custom';
    const tone: ConfirmModalTone =
      options.tone ??
      (mode === 'activate' ? 'success' : mode === 'delete' || mode === 'deactivate' ? 'error' : 'primary');

    state.value = {
      show: true,
      mode,
      title: options.title ?? defaultTitleFor(mode, tone),
      entityType: options.entityType ?? '',
      entityName: options.entityName ?? '',
      message: options.message ?? '',
      count: options.count ?? 1,
      tone,
      statusTransition:
        options.statusTransition !== undefined ? options.statusTransition : defaultTransitionFor(mode),
      confirmLabel: options.confirmLabel ?? defaultConfirmLabelFor(mode, tone),
      cancelLabel: options.cancelLabel ?? 'Cancel'
    };
    return new Promise<boolean>((resolve) => {
      pendingResolver = resolve;
    });
  };

  /** Figma 10178:13344 — Red AlertTriangle, error-tinted card, red Delete button. */
  const confirmDelete = (options: ConfirmDeleteOptions): Promise<boolean> =>
    confirmAction({ mode: 'delete', tone: 'error', ...options });

  /** Figma 10178:13400 — Red ToggleLeft, #FAFAFA card with error border + Active → Inactive badges, red Deactivate button. */
  const confirmDeactivate = (options: ConfirmDeleteOptions): Promise<boolean> =>
    confirmAction({
      mode: 'deactivate',
      tone: 'error',
      statusTransition: DEACTIVATE_TRANSITION,
      ...options
    });

  /** Figma 10178:13447 — Green ToggleRight, #FAFAFA card with success border + Inactive → Active badges, brand-blue Activate button. */
  const confirmActivate = (options: ConfirmDeleteOptions): Promise<boolean> =>
    confirmAction({
      mode: 'activate',
      tone: 'success',
      statusTransition: ACTIVATE_TRANSITION,
      ...options
    });

  const accept = () => resolvePending(true);
  const cancel = () => resolvePending(false);

  return {
    state,
    confirmDelete,
    confirmDeactivate,
    confirmActivate,
    confirmAction,
    accept,
    cancel
  };
};

export const useConfirmModal = useConfirmDelete;
