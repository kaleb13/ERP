import { ref, computed } from 'vue';

export type ThemeMode = 'light' | 'dark';
export type ThemePreference = 'light' | 'dark' | 'system';
export type ContrastMode = 'normal' | 'high';

const STORAGE_KEY = 'haleta-theme';
const CONTRAST_STORAGE_KEY = 'haleta-contrast';
const SWITCHING_CLASS = 'qmt-theme-switching';

let rafOuter: number | null = null;
let rafInner: number | null = null;

function getSystemTheme(): ThemeMode {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function getInitialPreference(): ThemePreference {
  if (typeof window === 'undefined') return 'light';
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'dark' || saved === 'light' || saved === 'system') {
      return saved;
    }
  } catch {
    // Ignore storage access errors in restricted environments
  }
  const attr = document.documentElement.getAttribute('data-theme');
  return attr === 'dark' ? 'dark' : 'light';
}

const systemTheme = ref<ThemeMode>(getSystemTheme());
const themePreference = ref<ThemePreference>(getInitialPreference());

function resolveEffectiveTheme(pref: ThemePreference): ThemeMode {
  return pref === 'system' ? systemTheme.value : pref;
}

const theme = ref<ThemeMode>(resolveEffectiveTheme(themePreference.value));

/**
 * Applies the active theme token set atomically.
 * When `unified` is true (user-initiated switch), CSS transitions are temporarily
 * suppressed across all elements for one paint frame so components with different
 * hover/focus transition durations (0ms, 120ms, 150ms, 200ms, 300ms) never lag
 * behind one another during light <-> dark switching.
 */
function applyTheme(mode: ThemeMode, unified = false) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;

  if (unified) {
    if (rafOuter !== null) {
      cancelAnimationFrame(rafOuter);
      rafOuter = null;
    }
    if (rafInner !== null) {
      cancelAnimationFrame(rafInner);
      rafInner = null;
    }
    root.classList.add(SWITCHING_CLASS);
  }

  root.setAttribute('data-theme', mode);
  root.classList.toggle('dark', mode === 'dark');
  root.style.colorScheme = mode;

  if (unified) {
    // Force a single synchronous style flush while transitions are disabled
    void window.getComputedStyle(root).backgroundColor;
    rafOuter = requestAnimationFrame(() => {
      rafOuter = null;
      rafInner = requestAnimationFrame(() => {
        rafInner = null;
        root.classList.remove(SWITCHING_CLASS);
      });
    });
  }
}

function getInitialContrast(): ContrastMode {
  if (typeof window === 'undefined') return 'normal';
  try {
    const saved = window.localStorage.getItem(CONTRAST_STORAGE_KEY);
    if (saved === 'high' || saved === 'normal') {
      return saved;
    }
  } catch {
    // Ignore storage access errors in restricted environments
  }
  const attr = document.documentElement.getAttribute('data-contrast');
  return attr === 'high' ? 'high' : 'normal';
}

const contrast = ref<ContrastMode>(getInitialContrast());

function applyContrast(mode: ContrastMode) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (mode === 'high') {
    root.setAttribute('data-contrast', 'high');
  } else {
    root.removeAttribute('data-contrast');
  }
}

// Listen for OS light/dark theme updates when Automatic ('system') is active
if (typeof window !== 'undefined' && window.matchMedia) {
  const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
  const handleSystemChange = (event: MediaQueryListEvent) => {
    systemTheme.value = event.matches ? 'dark' : 'light';
    if (themePreference.value === 'system') {
      const next = systemTheme.value;
      theme.value = next;
      applyTheme(next, true);
    }
  };
  if (typeof mediaQuery.addEventListener === 'function') {
    mediaQuery.addEventListener('change', handleSystemChange);
  } else if (typeof mediaQuery.addListener === 'function') {
    mediaQuery.addListener(handleSystemChange);
  }
}

// Synchronize DOM immediately on module load (no transition flash)
applyTheme(theme.value, false);
applyContrast(contrast.value);

export function useTheme() {
  const isDark = computed(() => theme.value === 'dark');
  const isHighContrast = computed(() => contrast.value === 'high');

  const setThemePreference = (pref: ThemePreference) => {
    systemTheme.value = getSystemTheme();
    const effective = resolveEffectiveTheme(pref);
    const samePreference = themePreference.value === pref;
    const sameDom = document.documentElement.getAttribute('data-theme') === effective;

    themePreference.value = pref;
    try {
      window.localStorage.setItem(STORAGE_KEY, pref);
    } catch {
      // Ignore storage write errors
    }

    if (samePreference && sameDom && theme.value === effective) {
      return;
    }

    theme.value = effective;
    applyTheme(effective, true);
  };

  const setTheme = (mode: ThemeMode) => {
    setThemePreference(mode);
  };

  const toggleTheme = () => {
    setThemePreference(theme.value === 'dark' ? 'light' : 'dark');
  };

  const setContrast = (mode: ContrastMode) => {
    contrast.value = mode;
    applyContrast(mode);
    try {
      window.localStorage.setItem(CONTRAST_STORAGE_KEY, mode);
    } catch {
      // Ignore storage write errors
    }
  };

  const toggleContrast = () => {
    setContrast(contrast.value === 'high' ? 'normal' : 'high');
  };

  return {
    theme,
    themePreference,
    systemTheme,
    isDark,
    setTheme,
    setThemePreference,
    toggleTheme,
    contrast,
    isHighContrast,
    setContrast,
    toggleContrast,
  };
}
