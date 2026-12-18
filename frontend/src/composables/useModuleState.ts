import { reactive } from 'vue';
import type { SearchModuleId } from '../utils/globalSearchCatalog';

export const DEFAULT_MODULE_ROUTES: Record<string, string> = {
  inventory: '/inventory/stock-summary',
  procurement: '/procurement/dashboard',
  hr: '/hr/employees',
  pms: '/pms/periods',
  company_setup: '/company-setup/entities',
  sys_config: '/sys-config',
  settings: '/settings',
  help: '/help'
};

export interface RecentPageEntry {
  path: string;
  label: string;
  module: string;
  moduleId: SearchModuleId;
  section: string;
  visitedAt: number;
}

export function resolveModuleIdFromPath(path: string): string | null {
  if (!path || path === '/') return null;
  if (path.startsWith('/procurement')) return 'procurement';
  if (path.startsWith('/hr')) return 'hr';
  if (path.startsWith('/pms')) return 'pms';
  if (path.startsWith('/company-setup')) return 'company_setup';
  if (path.startsWith('/sys-config')) return 'sys_config';
  if (path.startsWith('/settings')) return 'settings';
  if (path.startsWith('/help')) return 'help';
  if (path.startsWith('/inventory') || path.startsWith('/stock-summary')) return 'inventory';
  return null;
}

const STORAGE_KEY = 'haleta_module_state_v1';
const RECENT_STORAGE_KEY = 'haleta_recent_pages_v1';
const PINNED_STORAGE_KEY = 'haleta_pinned_routes_v1';

const DEFAULT_PINNED_PATHS = [
  '/procurement/requisitions',
  '/hr/employees',
  '/inventory/stock-summary'
];

interface ModuleStateStorage {
  lastRouteByModule: Record<string, string>;
  scrollTopByPath: Record<string, number>;
}

const loadState = (): ModuleStateStorage => {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        lastRouteByModule: parsed.lastRouteByModule || {},
        scrollTopByPath: parsed.scrollTopByPath || {}
      };
    }
  } catch {
    // Ignore storage read errors
  }
  return {
    lastRouteByModule: {},
    scrollTopByPath: {}
  };
};

const loadRecentPages = (): RecentPageEntry[] => {
  try {
    const raw = localStorage.getItem(RECENT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.slice(0, 6);
    }
  } catch {
    // Ignore storage read errors
  }
  return [];
};

const loadPinnedPaths = (): string[] => {
  try {
    const raw = localStorage.getItem(PINNED_STORAGE_KEY);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Ignore storage read errors
  }
  return [...DEFAULT_PINNED_PATHS];
};

const state = reactive<ModuleStateStorage>(loadState());
const palettePrefs = reactive<{
  recentPages: RecentPageEntry[];
  pinnedPaths: string[];
}>({
  recentPages: loadRecentPages(),
  pinnedPaths: loadPinnedPaths()
});

const persist = () => {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage write errors
  }
};

const persistRecent = () => {
  try {
    localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(palettePrefs.recentPages));
  } catch {
    // Ignore storage write errors
  }
};

const persistPinned = () => {
  try {
    localStorage.setItem(PINNED_STORAGE_KEY, JSON.stringify(palettePrefs.pinnedPaths));
  } catch {
    // Ignore storage write errors
  }
};

export function recordRouteForModule(fullPath: string): void {
  const cleanPath = (fullPath || '').split('?')[0];
  if (/\/create$|\/edit$|\/shifts\/assign-planner$/.test(cleanPath)) return;
  const modId = resolveModuleIdFromPath(fullPath);
  if (!modId) return;
  state.lastRouteByModule[modId] = fullPath;
  persist();
}

export function recordRecentPage(entry: Omit<RecentPageEntry, 'visitedAt'>): void {
  if (!entry.path || entry.path === '/') return;
  const cleanPath = entry.path.split('?')[0];
  const filtered = palettePrefs.recentPages.filter((r) => r.path !== cleanPath);
  palettePrefs.recentPages = [
    { ...entry, path: cleanPath, visitedAt: Date.now() },
    ...filtered
  ].slice(0, 6);
  persistRecent();
}

export function isPinnedFavorite(path: string): boolean {
  const cleanPath = path.split('?')[0];
  return palettePrefs.pinnedPaths.includes(cleanPath);
}

export function togglePinFavorite(path: string): boolean {
  const cleanPath = path.split('?')[0];
  if (palettePrefs.pinnedPaths.includes(cleanPath)) {
    palettePrefs.pinnedPaths = palettePrefs.pinnedPaths.filter((p) => p !== cleanPath);
    persistPinned();
    return false;
  }
  palettePrefs.pinnedPaths = [cleanPath, ...palettePrefs.pinnedPaths].slice(0, 8);
  persistPinned();
  return true;
}

export function setModuleRouteOverride(moduleId: string, fullPath: string): void {
  if (!moduleId) return;
  state.lastRouteByModule[moduleId] = fullPath;
  persist();
}

export function getModuleTargetRoute(moduleId: string, fallbackRoute?: string): string {
  return state.lastRouteByModule[moduleId] || fallbackRoute || DEFAULT_MODULE_ROUTES[moduleId] || '/';
}

export function saveScrollPosition(fullPath: string, scrollTop: number): void {
  if (!fullPath) return;
  const clamped = Math.max(0, Math.round(scrollTop));
  if (state.scrollTopByPath[fullPath] === clamped) return;
  state.scrollTopByPath[fullPath] = clamped;
  persist();
}

export function getSavedScrollPosition(fullPath: string): number {
  return state.scrollTopByPath[fullPath] ?? 0;
}

export function useModuleState() {
  return {
    state,
    palettePrefs,
    resolveModuleIdFromPath,
    recordRouteForModule,
    recordRecentPage,
    isPinnedFavorite,
    togglePinFavorite,
    setModuleRouteOverride,
    getModuleTargetRoute,
    saveScrollPosition,
    getSavedScrollPosition
  };
}
