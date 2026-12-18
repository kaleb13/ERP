import { computed, reactive, ref } from 'vue';
import type { TourDefinition, TourStep } from '../tours/tourTypes';
import { modulesRailTour } from '../tours/modulesRailTour';

const STORAGE_KEY = 'haleta-guided-tours-v1';

interface TourStore {
  completed: Record<string, boolean>;
  dismissed: Record<string, boolean>;
  hintSeen: Record<string, boolean>;
}

const loadStore = (): TourStore => {
  if (typeof window === 'undefined') return { completed: {}, dismissed: {}, hintSeen: {} };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<TourStore>;
      return {
        completed: parsed.completed ?? {},
        dismissed: parsed.dismissed ?? {},
        hintSeen: parsed.hintSeen ?? {}
      };
    }
  } catch {
    // Ignore storage/parse errors
  }
  return { completed: {}, dismissed: {}, hintSeen: {} };
};

const store = reactive<TourStore>(loadStore());

const persist = () => {
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        completed: store.completed,
        dismissed: store.dismissed,
        hintSeen: store.hintSeen
      })
    );
  } catch {
    // Ignore storage write errors
  }
};

/** Register active onboarding guides here. */
const TOURS: TourDefinition[] = [modulesRailTour];

const activeTourId = ref<string | null>(null);
const stepIndex = ref(0);

const activeTour = computed<TourDefinition | null>(
  () => TOURS.find((t) => t.id === activeTourId.value) ?? null
);

const activeStep = computed<TourStep | null>(
  () => activeTour.value?.steps[stepIndex.value] ?? null
);

const isActive = computed(() => Boolean(activeTour.value && activeStep.value));

const totalSteps = computed(() => activeTour.value?.steps.length ?? 0);

const routeMatches = (pattern: string | RegExp | undefined, path: string): boolean => {
  if (!pattern) return true;
  return typeof pattern === 'string' ? pattern === path : pattern.test(path);
};

export const useGuidedTour = () => {
  const startTour = (tourId: string, initialStepIndex = 0) => {
    const tour = TOURS.find((t) => t.id === tourId);
    if (!tour) return;
    activeTourId.value = tourId;
    stepIndex.value = Math.max(0, Math.min(initialStepIndex, tour.steps.length - 1));
    delete store.dismissed[tourId];
    delete store.hintSeen[tourId];
    persist();
  };

  const endTour = (reason: 'completed' | 'dismissed') => {
    const id = activeTourId.value;
    if (id) {
      if (reason === 'completed') {
        store.completed[id] = true;
        delete store.dismissed[id];
        store.hintSeen[id] = true;
      } else {
        store.dismissed[id] = true;
        delete store.hintSeen[id];
      }
      persist();
    }
    activeTourId.value = null;
    stepIndex.value = 0;
  };

  const isSkippedHintActive = (tourId: string): boolean =>
    Boolean(
      store.dismissed[tourId] &&
        !store.completed[tourId] &&
        !store.hintSeen[tourId] &&
        activeTourId.value !== tourId
    );

  const markSkippedHintSeen = (tourId: string) => {
    if (store.hintSeen[tourId]) return;
    store.hintSeen[tourId] = true;
    persist();
  };

  const goToStep = (index: number) => {
    if (!activeTour.value) return;
    if (index < 0 || index >= activeTour.value.steps.length) return;
    stepIndex.value = index;
  };

  const nextStep = () => {
    if (!activeTour.value) return;
    if (stepIndex.value >= activeTour.value.steps.length - 1) {
      endTour('completed');
      return;
    }
    stepIndex.value += 1;
  };

  const prevStep = () => {
    const tour = activeTour.value;
    const step = activeStep.value;
    if (!tour || !step) return;
    if (step.backTo) {
      const idx = tour.steps.findIndex((s) => s.id === step.backTo);
      if (idx >= 0) {
        stepIndex.value = idx;
        return;
      }
    }
    if (stepIndex.value > 0) stepIndex.value -= 1;
  };

  const tourForRoute = (path: string): TourDefinition | undefined =>
    TOURS.find((t) => typeof t.autoStartRoute === 'string' && t.autoStartRoute === path) ??
    TOURS.find((t) => routeMatches(t.autoStartRoute, path));

  const shouldAutoStart = (path: string): TourDefinition | undefined =>
    TOURS.find(
      (t) =>
        routeMatches(t.autoStartRoute, path) &&
        !store.completed[t.id] &&
        !store.dismissed[t.id]
    );

  /** Start the tour that belongs to the current page (used by the profile menu "Guided Tour"). */
  const startTourForRoute = (path: string): boolean => {
    const direct = tourForRoute(path);
    if (direct) {
      startTour(direct.id, 0);
      return true;
    }
    const subRouteTour = TOURS.find((t) => t.steps.some((s) => routeMatches(s.route, path)));
    if (!subRouteTour) return false;
    const matchIdx = subRouteTour.steps.findIndex((s) => routeMatches(s.route, path));
    startTour(subRouteTour.id, matchIdx >= 0 ? matchIdx : 0);
    return true;
  };

  const resetAllTours = () => {
    store.completed = {};
    store.dismissed = {};
    store.hintSeen = {};
    persist();
  };

  return {
    isActive,
    activeTourId,
    activeTour,
    activeStep,
    currentStep: activeStep,
    stepIndex,
    totalSteps,
    startTour,
    endTour,
    goToStep,
    nextStep,
    prevStep,
    shouldAutoStart,
    startTourForRoute,
    resetAllTours,
    isSkippedHintActive,
    markSkippedHintSeen,
    routeMatches
  };
};
