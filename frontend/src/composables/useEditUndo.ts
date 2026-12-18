import { computed, nextTick, ref, type ComputedRef, type Ref } from 'vue';
import { markFormClean } from './useUnsavedFormGuard';
import { useToast } from './useToast';

const cloneValue = <T>(val: T): T => {
  if (val === null || val === undefined || typeof val !== 'object') return val;
  try {
    return JSON.parse(JSON.stringify(val));
  } catch {
    return val;
  }
};

export interface UseEditUndoOptions<T = unknown> {
  isEditMode: Ref<boolean> | ComputedRef<boolean>;
  isSaved: Ref<boolean>;
  isDraft?: Ref<boolean>;
  isHydrating?: Ref<boolean>;
  captureState: () => T;
  restoreState: (snapshot: T) => void;
  onAfterUndo?: () => void;
}

/**
 * Shared Edit-mode snapshot & Undo Change controller.
 * Keeps `SaveStateBadge` (`Saved`/`Draft Saved` vs `Not Saved`) and the top-bar
 * `Clear Form` <-> `Undo Change` button in lockstep across all edit pages.
 */
export function useEditUndo<T = unknown>(options: UseEditUndoOptions<T>) {
  const { toast } = useToast();
  const baselineSnapshot = ref<T | null>(null) as Ref<T | null>;
  const baselineDraft = ref(false);
  const isUndoing = ref(false);

  const hasBaseline = computed(() => baselineSnapshot.value !== null);

  const canUndo = computed(() =>
    Boolean(options.isEditMode.value && hasBaseline.value && !options.isSaved.value)
  );

  const captureBaseline = () => {
    if (!options.isEditMode.value) {
      baselineSnapshot.value = null;
      return;
    }
    baselineSnapshot.value = cloneValue(options.captureState());
    baselineDraft.value = Boolean(options.isDraft?.value);
  };

  const resetBaseline = () => {
    baselineSnapshot.value = null;
  };

  const undoChanges = async () => {
    if (!canUndo.value || baselineSnapshot.value === null || isUndoing.value) return;
    isUndoing.value = true;
    if (options.isHydrating) {
      options.isHydrating.value = true;
    }

    try {
      options.restoreState(cloneValue(baselineSnapshot.value));
      if (options.isDraft) {
        options.isDraft.value = baselineDraft.value;
      }
      options.onAfterUndo?.();
      options.isSaved.value = true;
      await nextTick();
      options.isSaved.value = true;
      markFormClean();
      toast.info('Unsaved changes undone.');
    } finally {
      if (options.isHydrating) {
        options.isHydrating.value = false;
      }
      isUndoing.value = false;
    }
  };

  return {
    canUndo,
    hasBaseline,
    isUndoing,
    captureBaseline,
    resetBaseline,
    undoChanges
  };
}
