import { getCurrentInstance, nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { useRoute, type Router } from 'vue-router';
import { resolveModuleIdFromPath, setModuleRouteOverride } from './useModuleState';
import { useToast } from './useToast';

export type GuardFieldKind =
  | 'input'
  | 'select'
  | 'textarea'
  | 'richtext'
  | 'checkbox'
  | 'toggle'
  | 'combobox'
  | 'subtable';

export interface ParkedFieldSnapshot {
  slotKey: string;
  label: string;
  kind: GuardFieldKind;
  value: any;
}

export interface ParkedDraftEntry {
  id: string;
  createPath: string;
  directoryPaths: string[];
  moduleId: string;
  entityType: string;
  title: string;
  summary: string;
  parkedAt: string;
  parkedTimestamp: number;
  filledCount: number;
  fields: ParkedFieldSnapshot[];
}

interface RegisteredField {
  slotKey: string;
  label: string;
  kind: GuardFieldKind;
  getValue: () => any;
  setValue: (val: any) => void;
}

const STORAGE_KEY = 'haleta_parked_drafts_v1';

const deepClone = <T>(val: T): T => {
  if (val === null || val === undefined || typeof val !== 'object') return val;
  try {
    return JSON.parse(JSON.stringify(val));
  } catch {
    return val;
  }
};

const isMeaningfulValue = (val: any): boolean => {
  if (val === null || val === undefined || val === false || val === '') return false;
  if (Array.isArray(val)) return val.length > 0;
  if (typeof val === 'string') {
    const stripped = val.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, '').trim();
    return stripped.length > 0;
  }
  return true;
};

const slugify = (s: string) =>
  (s || 'field')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'field';

const formatParkedTime = (ts: number): string => {
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit'
    }).format(new Date(ts));
  } catch {
    return 'Just now';
  }
};

export function isFormRoutePath(path: string): boolean {
  if (!path) return false;
  const clean = path.split('?')[0];
  return /\/create$|\/edit$|\/shifts\/assign-planner$/.test(clean);
}

export function inferDirectoryPaths(formPath: string): string[] {
  const clean = (formPath || '').split('?')[0].replace(/\/+$/, '');
  const paths = new Set<string>();

  if (clean === '/hr/shifts/assign-planner') {
    paths.add('/hr/shift-assignments');
    paths.add('/hr/shifts');
  }

  let base = clean;
  if (clean.endsWith('/create')) {
    base = clean.slice(0, -'/create'.length);
  } else if (/\/edit$/.test(clean)) {
    base = clean.replace(/\/[^/]+\/edit$/, '').replace(/\/edit$/, '');
  }

  if (base && base !== '/') {
    paths.add(base);
    const parent = base.replace(/\/[^/]+$/, '');
    const segCount = base.split('/').filter(Boolean).length;
    if (segCount >= 3 && parent && parent !== '/') {
      paths.add(parent);
    }
  }

  return Array.from(paths);
}

const loadDrafts = (): Record<string, ParkedDraftEntry> => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) || {};
    }
  } catch {
    // Ignore storage read errors
  }
  return {};
};

const parkedDrafts = ref<Record<string, ParkedDraftEntry>>(loadDrafts());

const persistDrafts = () => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(parkedDrafts.value));
  } catch {
    // Ignore storage write errors
  }
};

// Active form session state
const activeRoutePath = ref('');
const isDirty = ref(false);
const activeEntityTitle = ref('');
const fieldSequenceMap = new Map<string, number>();
const registeredFields = new Map<string, RegisteredField>();

let isRestoring = false;
let directSaveBypassUntil = 0;
let programmaticBypass = false;
let modalSaveInterceptedNavigation = false;
let pendingRestoreDraft: ParkedDraftEntry | null = null;
let routerRef: Router | null = null;
let pendingDecisionResolver: ((allow: boolean | string) => void) | null = null;

export const unsavedModalState = reactive({
  show: false,
  entityType: 'Form Draft',
  title: '',
  filledCount: 0,
  targetFullPath: '',
  fromFullPath: '',
  isSaving: false
});

export function setUnsavedGuardRouter(router: Router) {
  routerRef = router;
}

export function resetActiveFormTracking(newPath: string) {
  activeRoutePath.value = (newPath || '').split('?')[0];
  isDirty.value = false;
  activeEntityTitle.value = '';
  fieldSequenceMap.clear();
  registeredFields.clear();
}

export function markDirectSaveIntent(ms = 900) {
  directSaveBypassUntil = Date.now() + ms;
}

export function markFormClean() {
  isDirty.value = false;
}

export function shouldBypassUnsavedGuard(fromPath?: string): boolean {
  if (programmaticBypass) return true;
  if (unsavedModalState.isSaving) {
    modalSaveInterceptedNavigation = true;
    return true;
  }
  if (Date.now() <= directSaveBypassUntil) {
    if (fromPath) {
      removeParkedDraft(fromPath.split('?')[0]);
    }
    isDirty.value = false;
    return true;
  }
  return false;
}

export function getIsActiveFormDirty(): boolean {
  return isDirty.value;
}

const resolveActiveEntityType = (path: string): string => {
  const heading = document.querySelector(
    '.page-content h1, .page-content .create-title, .page-content .page-title, .page-content .breadcrumb-current'
  );
  const rawHeading = heading?.textContent?.trim() || '';
  if (rawHeading) {
    const cleaned = rawHeading.replace(/^(Create|New|Edit)\s+/i, '').trim();
    if (cleaned && cleaned.length < 60) return cleaned;
  }
  const dir = inferDirectoryPaths(path)[0] || path;
  const lastSeg = dir.split('/').filter(Boolean).pop() || 'Record';
  return lastSeg
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')
    .replace(/s$/, '');
};

const resolveDraftTitle = (entityType: string): string => {
  if (activeEntityTitle.value.trim()) return activeEntityTitle.value.trim();
  for (const field of registeredFields.values()) {
    if (field.kind === 'input' || field.kind === 'combobox') {
      const val = String(field.getValue() ?? '').trim();
      if (val && val.length <= 80 && /(title|name|subject|label)/i.test(field.label)) {
        return val;
      }
    }
  }
  for (const field of registeredFields.values()) {
    if (field.kind === 'input') {
      const val = String(field.getValue() ?? '').trim();
      if (val && val.length >= 2 && val.length <= 70) return val;
    }
  }
  return `New ${entityType}`;
};

const countFilledFields = (fields: ParkedFieldSnapshot[]): number => {
  let count = 0;
  for (const f of fields) {
    if (f.kind === 'subtable' && Array.isArray(f.value)) {
      if (f.value.length > 0) count += 1;
    } else if (isMeaningfulValue(f.value)) {
      count += 1;
    }
  }
  return count;
};

export function useFormFieldSync(options: {
  kind: GuardFieldKind;
  getLabel: () => string;
  getValue: () => any;
  setValue: (val: any) => void;
  getElement?: () => HTMLElement | null;
}) {
  let slotKey: string | null = null;
  let routePathAtMount = '';

  const safeRoute = (() => {
    try {
      return getCurrentInstance() ? useRoute() : null;
    } catch {
      return null;
    }
  })();

  const isEligibleElement = (el: HTMLElement | null): boolean => {
    if (!el) return true;
    if (
      el.closest(
        '.modal-backdrop, .erp-modal, .qmt-modal, .base-drawer, .qmt-drawer, .table-section-card, .topbar'
      )
    ) {
      return false;
    }
    if (options.kind !== 'subtable' && el.closest('.dynamic-subtable-root')) {
      return false;
    }
    return true;
  };

  onMounted(() => {
    const path = safeRoute?.path || window.location.pathname;
    if (!isFormRoutePath(path)) return;
    const el = options.getElement?.() || null;
    if (!isEligibleElement(el)) return;

    routePathAtMount = path.split('?')[0];
    const cleanLabel = (options.getLabel() || options.kind).trim();
    const baseKey = `${slugify(cleanLabel)}_${options.kind}`;
    let nextIdx = 1;
    while (registeredFields.has(`${baseKey}__${nextIdx}`)) {
      nextIdx += 1;
    }
    fieldSequenceMap.set(baseKey, nextIdx);
    slotKey = `${baseKey}__${nextIdx}`;

    registeredFields.set(slotKey, {
      slotKey,
      label: cleanLabel,
      kind: options.kind,
      getValue: () => deepClone(options.getValue()),
      setValue: options.setValue
    });

    // If a parked draft is awaiting hydration for this route, apply matching field immediately
    if (
      pendingRestoreDraft &&
      pendingRestoreDraft.createPath.split('?')[0] === routePathAtMount
    ) {
      const match =
        pendingRestoreDraft.fields.find((f) => f.slotKey === slotKey) ||
        pendingRestoreDraft.fields.find(
          (f) => f.label && f.label === cleanLabel && f.kind === options.kind
        );
      if (match) {
        isRestoring = true;
        nextTick(() => {
          try {
            options.setValue(deepClone(match.value));
          } finally {
            setTimeout(() => {
              isRestoring = false;
            }, 60);
          }
        });
      }
    }
  });

  onBeforeUnmount(() => {
    if (slotKey) {
      registeredFields.delete(slotKey);
    }
  });

  const notifyUserEdit = (newValue?: any) => {
    if (isRestoring) return;
    const path = safeRoute?.path || window.location.pathname;
    if (!isFormRoutePath(path)) return;
    const el = options.getElement?.() || null;
    if (
      el &&
      el.closest('.modal-backdrop, .erp-modal, .qmt-modal, .base-drawer, .qmt-drawer, .table-section-card, .topbar')
    ) {
      return;
    }
    isDirty.value = true;
    const lbl = options.getLabel();
    if (lbl && /(title|name|subject)/i.test(lbl) && typeof newValue === 'string') {
      activeEntityTitle.value = newValue;
    }
  };

  return { notifyUserEdit };
}

const safeReadFieldValue = (field: RegisteredField) => {
  try {
    return field.getValue();
  } catch {
    return undefined;
  }
};

export function promptUnsavedChanges(
  fromFullPath: string,
  toFullPath: string
): Promise<boolean | string> {
  if (pendingDecisionResolver) {
    const prev = pendingDecisionResolver;
    pendingDecisionResolver = null;
    prev(false);
  }

  const fromPath = (fromFullPath || '').split('?')[0];
  const entityType = resolveActiveEntityType(fromPath);
  const title = resolveDraftTitle(entityType);
  const snapshotFields: ParkedFieldSnapshot[] = Array.from(registeredFields.values()).map((f) => ({
    slotKey: f.slotKey,
    label: f.label,
    kind: f.kind,
    value: safeReadFieldValue(f)
  }));

  unsavedModalState.entityType = entityType;
  unsavedModalState.title = title;
  unsavedModalState.filledCount = Math.max(1, countFilledFields(snapshotFields));
  unsavedModalState.fromFullPath = fromFullPath;
  unsavedModalState.targetFullPath = toFullPath;
  unsavedModalState.isSaving = false;
  unsavedModalState.show = true;

  return new Promise((resolve) => {
    pendingDecisionResolver = resolve;
  });
}

const resolveDecision = (result: boolean | string) => {
  unsavedModalState.show = false;
  unsavedModalState.isSaving = false;
  const r = pendingDecisionResolver;
  pendingDecisionResolver = null;
  if (r) r(result);
};

export function confirmParkAndLeave() {
  const { toast } = useToast();
  const fromPath = (unsavedModalState.fromFullPath || window.location.pathname).split('?')[0];
  const snapshotFields: ParkedFieldSnapshot[] = Array.from(registeredFields.values()).map((f) => ({
    slotKey: f.slotKey,
    label: f.label,
    kind: f.kind,
    value: safeReadFieldValue(f)
  }));
  const now = Date.now();
  const dirPaths = inferDirectoryPaths(fromPath);
  const entityType = unsavedModalState.entityType || resolveActiveEntityType(fromPath);
  const title = resolveDraftTitle(entityType);
  const filledCount = Math.max(1, countFilledFields(snapshotFields));
  const moduleId = resolveModuleIdFromPath(fromPath) || '';

  const entry: ParkedDraftEntry = {
    id: fromPath,
    createPath: unsavedModalState.fromFullPath || fromPath,
    directoryPaths: dirPaths,
    moduleId,
    entityType,
    title,
    summary: `${filledCount} ${filledCount === 1 ? 'field' : 'fields'} saved`,
    parkedAt: formatParkedTime(now),
    parkedTimestamp: now,
    filledCount,
    fields: snapshotFields
  };

  parkedDrafts.value = {
    ...parkedDrafts.value,
    [fromPath]: entry
  };
  persistDrafts();

  // If leaving to another module, remember directory path for returning cleanly to see the Parked card
  const targetModId = resolveModuleIdFromPath(unsavedModalState.targetFullPath);
  if (moduleId && targetModId !== moduleId && dirPaths[0]) {
    setModuleRouteOverride(moduleId, dirPaths[0]);
  }

  isDirty.value = false;
  toast.info(`Parked "${title}". Resume it anytime above the table.`);
  resolveDecision(true);
}

const findActiveSaveButton = (): HTMLButtonElement | null => {
  const root = document.querySelector('.page-content');
  if (!root) return null;

  const candidates = Array.from(root.querySelectorAll<HTMLButtonElement>('button')).filter((btn) => {
    if (btn.disabled) return false;
    if (btn.closest('.modal-backdrop, .erp-modal, .qmt-modal, .table-section-card')) return false;
    const text = (btn.textContent || '').trim();
    return /^(save|save & submit|save changes|submit|create|update)$/i.test(text);
  });

  // Prefer primary button if multiple match
  const primary = candidates.find(
    (b) => b.classList.contains('qmt-btn--primary') || b.classList.contains('btn-primary')
  );
  return primary || candidates[0] || null;
};

export async function confirmSaveAndLeave() {
  const fromPath = (unsavedModalState.fromFullPath || window.location.pathname).split('?')[0];
  const saveBtn = findActiveSaveButton();

  if (!saveBtn) {
    // Fallback: close modal and stay if no save trigger found
    const { toast } = useToast();
    toast.warning('Could not trigger Save automatically. Please save directly on the form.');
    resolveDecision(false);
    return;
  }

  unsavedModalState.isSaving = true;
  modalSaveInterceptedNavigation = false;
  saveBtn.click();

  // Allow synchronous or short-async validation & router.push inside page's handleSave()
  await nextTick();
  await new Promise((r) => setTimeout(r, 140));

  if (modalSaveInterceptedNavigation) {
    // Validation succeeded and page navigated cleanly; ensure user lands at requested target or saved destination
    removeParkedDraft(fromPath);
    isDirty.value = false;
    const target = unsavedModalState.targetFullPath;
    resolveDecision(false);
    if (target && routerRef && routerRef.currentRoute.value.fullPath !== target) {
      programmaticBypass = true;
      await routerRef.push(target).finally(() => {
        programmaticBypass = false;
      });
    }
    return;
  }

  // Validation failed — stay on form so inline field errors remain visible
  unsavedModalState.isSaving = false;
  resolveDecision(false);
}

export function confirmDiscardAndLeave() {
  const { toast } = useToast();
  const fromPath = (unsavedModalState.fromFullPath || window.location.pathname).split('?')[0];
  const moduleId = resolveModuleIdFromPath(fromPath) || '';
  const targetModId = resolveModuleIdFromPath(unsavedModalState.targetFullPath);
  const dirPaths = inferDirectoryPaths(fromPath);

  removeParkedDraft(fromPath);
  isDirty.value = false;

  if (moduleId && targetModId !== moduleId && dirPaths[0]) {
    setModuleRouteOverride(moduleId, dirPaths[0]);
  }

  toast.info('Unsaved changes discarded.');
  resolveDecision(true);
}

export function cancelUnsavedModal() {
  resolveDecision(false);
}

export function getParkedDraftsForDirectory(dirPath: string): ParkedDraftEntry[] {
  const cleanDir = (dirPath || '').split('?')[0].replace(/\/+$/, '');
  return Object.values(parkedDrafts.value)
    .filter((entry) => entry.directoryPaths.includes(cleanDir))
    .sort((a, b) => b.parkedTimestamp - a.parkedTimestamp);
}

export function removeParkedDraft(id: string) {
  if (!parkedDrafts.value[id]) return;
  const copy = { ...parkedDrafts.value };
  delete copy[id];
  parkedDrafts.value = copy;
  persistDrafts();
}

export async function resumeParkedDraft(entry: ParkedDraftEntry, router: Router) {
  pendingRestoreDraft = deepClone(entry);
  removeParkedDraft(entry.id);
  await router.push(entry.createPath);
  // Keep dirty true once hydrated so user can park/save/discard again if leaving mid-edit
  setTimeout(() => {
    if (pendingRestoreDraft && pendingRestoreDraft.createPath === entry.createPath) {
      isDirty.value = true;
      pendingRestoreDraft = null;
    }
  }, 500);
}

export function useUnsavedFormGuard() {
  return {
    parkedDrafts,
    unsavedModalState,
    isDirty,
    getParkedDraftsForDirectory,
    removeParkedDraft,
    resumeParkedDraft,
    confirmParkAndLeave,
    confirmSaveAndLeave,
    confirmDiscardAndLeave,
    cancelUnsavedModal,
    markDirectSaveIntent,
    markFormClean
  };
}
