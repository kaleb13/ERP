import { computed, ref } from 'vue';

/** One thing to fix before a form can be saved; `go` takes the user to it. */
export interface ChecklistProblem {
  id: string;
  text: string;
  go: () => void;
}

/**
 * Keeps the problems found on Save or Submit and reviews them again as the user edits:
 * a listed problem that `collect` no longer returns is marked done.
 * `collect` must only read the form (no toasts, no writes), because it runs on every edit.
 */
export function useProblemChecklist(collect: (asDraft: boolean) => ChecklistProblem[]) {
  const listed = ref<ChecklistProblem[]>([]);
  /** Whether the save that failed was a draft, so the card can offer the same action again. */
  const asDraft = ref(false);

  const live = computed(() =>
    listed.value.length > 0
      ? new Map(collect(asDraft.value).map((p) => [p.id, p]))
      : new Map<string, ChecklistProblem>()
  );

  const items = computed(() =>
    listed.value.map((p) => ({
      id: p.id,
      text: live.value.get(p.id)?.text ?? p.text,
      done: !live.value.has(p.id)
    }))
  );

  const isOpen = computed(() => listed.value.length > 0);

  /** Lists every current problem; returns true when there are none and the save may go on. */
  const check = (draft = false): boolean => {
    asDraft.value = draft;
    listed.value = collect(draft);
    return listed.value.length === 0;
  };
  const clear = () => {
    listed.value = [];
  };
  const goTo = (id: string) => {
    (live.value.get(id) ?? listed.value.find((p) => p.id === id))?.go();
  };

  return { items, isOpen, asDraft, check, clear, goTo };
}

/**
 * Turns `{ field: message }` errors into problems. Each leads to the element carrying
 * `data-problem="<field>"`; `open` first shows the tab or section that holds the field.
 */
export function fieldProblems(
  errors: Record<string, string | undefined>,
  open?: (field: string) => void
): ChecklistProblem[] {
  return Object.entries(errors)
    .filter((entry): entry is [string, string] => Boolean(entry[1]))
    .map(([field, text]) => ({
      id: field,
      text,
      go: () => {
        open?.(field);
        focusProblemTarget(`[data-problem="${field}"]`);
      }
    }));
}

/** Selectors for a `DynamicSubTable` cell, else its row, else the section carrying `data-problem`. */
export function rowTargets(section: string, index: number, key?: string): string[] {
  return [
    ...(key ? [`[data-problem="${section}"] [data-cell-row="${index}"][data-cell-key="${key}"]`] : []),
    `[data-problem="${section}"] tr[data-row-index="${index}"]`,
    `[data-problem="${section}"]`
  ];
}

const FIELD = 'input:not([type="hidden"]):not([disabled]), textarea:not([disabled]), button:not([disabled]), [contenteditable="true"]';

/**
 * Scrolls to the first selector that matches, focuses its field and outlines it briefly.
 * Waits a few frames so a tab or popup that was just opened has time to render.
 */
export function focusProblemTarget(...selectors: string[]) {
  let tries = 0;
  const attempt = () => {
    const el = selectors.map((s) => document.querySelector<HTMLElement>(s)).find(Boolean);
    if (!el) {
      tries += 1;
      if (tries < 20) requestAnimationFrame(attempt);
      return;
    }
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const field = el.matches(FIELD) ? el : el.querySelector<HTMLElement>(FIELD);
    field?.focus({ preventScroll: true });
    el.classList.add('problem-target-flash');
    window.setTimeout(() => el.classList.remove('problem-target-flash'), 1800);
  };
  requestAnimationFrame(attempt);
}
