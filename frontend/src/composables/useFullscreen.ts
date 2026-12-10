import { onMounted, onUnmounted, ref } from 'vue';

export type LocaleCode = 'en' | 'am';

const LOCALE_STORAGE_KEY = 'haleta-locale';

const getDocumentFullscreenEl = (): Element | null => {
  if (typeof document === 'undefined') return null;
  const doc = document as Document & { webkitFullscreenElement?: Element | null };
  return doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
};

const isFullscreen = ref<boolean>(Boolean(getDocumentFullscreenEl()));
let listenerCount = 0;

const syncFullscreenState = () => {
  isFullscreen.value = Boolean(getDocumentFullscreenEl());
};

export function useFullscreen() {
  onMounted(() => {
    syncFullscreenState();
    if (listenerCount === 0 && typeof document !== 'undefined') {
      document.addEventListener('fullscreenchange', syncFullscreenState);
      document.addEventListener('webkitfullscreenchange', syncFullscreenState);
    }
    listenerCount += 1;
  });

  onUnmounted(() => {
    listenerCount = Math.max(0, listenerCount - 1);
    if (listenerCount === 0 && typeof document !== 'undefined') {
      document.removeEventListener('fullscreenchange', syncFullscreenState);
      document.removeEventListener('webkitfullscreenchange', syncFullscreenState);
    }
  });

  const toggleFullscreen = async (): Promise<boolean> => {
    if (typeof document === 'undefined') return false;
    const doc = document as Document & {
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    const root = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };

    try {
      if (getDocumentFullscreenEl()) {
        if (doc.exitFullscreen) await doc.exitFullscreen();
        else if (doc.webkitExitFullscreen) await doc.webkitExitFullscreen();
      } else {
        if (root.requestFullscreen) await root.requestFullscreen();
        else if (root.webkitRequestFullscreen) await root.webkitRequestFullscreen();
      }
      syncFullscreenState();
      return true;
    } catch {
      syncFullscreenState();
      return false;
    }
  };

  return {
    isFullscreen,
    toggleFullscreen
  };
}

const getInitialLocale = (): LocaleCode => {
  if (typeof window === 'undefined') return 'en';
  try {
    const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (saved === 'am' || saved === 'en') return saved;
  } catch {
    // Ignore storage read errors
  }
  return 'en';
};

const locale = ref<LocaleCode>(getInitialLocale());

export function useLocale() {
  const setLocale = (next: LocaleCode) => {
    locale.value = next;
    if (typeof document !== 'undefined') {
      document.documentElement.lang = next;
    }
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
    } catch {
      // Ignore storage write errors
    }
  };

  return {
    locale,
    setLocale
  };
}
