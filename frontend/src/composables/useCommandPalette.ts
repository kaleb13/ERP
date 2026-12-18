import { computed, type Ref } from 'vue';
import type { Router } from 'vue-router';
import {
  findCatalogItemByPath,
  QUICK_COMMANDS,
  searchGlobalCatalog,
  searchLiveRecords,
  searchQuickCommands,
  type GlobalSearchItem
} from '../utils/globalSearchCatalog';
import { useModuleState } from './useModuleState';
import { useUnsavedFormGuard, type ParkedDraftEntry } from './useUnsavedFormGuard';
import { evaluateCalculator, type CalculationResult } from '../utils/quickCalculator';
import { useTheme } from './useTheme';
import { useLocale } from './useFullscreen';
import { useCalendarSystem } from '../utils/dateFormat';

export interface SearchPaletteSection {
  key: string;
  label: string;
  items: GlobalSearchItem[];
}

export function useCommandPalette(
  query: Ref<string>,
  options: {
    onToggleSidebar?: () => void;
    onUnsubscribedItem?: (item: GlobalSearchItem) => void;
    onCopyCalculation?: (calc: CalculationResult) => void;
  } = {}
) {
  const { palettePrefs, resolveModuleIdFromPath, isPinnedFavorite, togglePinFavorite } = useModuleState();
  const { parkedDrafts, resumeParkedDraft } = useUnsavedFormGuard();
  const { setThemePreference } = useTheme();
  const { locale, setLocale } = useLocale();
  const { calendarSystem, setCalendarSystem } = useCalendarSystem();

  const calcResult = computed<CalculationResult | null>(() => evaluateCalculator(query.value));

  const parkedDraftMap = computed(() => {
    const map = new Map<string, ParkedDraftEntry>();
    for (const draft of Object.values(parkedDrafts.value)) {
      map.set(draft.id, draft);
    }
    return map;
  });

  const sections = computed<SearchPaletteSection[]>(() => {
    const q = query.value.trim();

    if (!q) {
      const result: SearchPaletteSection[] = [];

      // 1. Parked Drafts
      const drafts = Object.values(parkedDrafts.value)
        .sort((a, b) => b.parkedTimestamp - a.parkedTimestamp)
        .slice(0, 4);
      if (drafts.length > 0) {
        result.push({
          key: 'parked-drafts',
          label: 'Parked Drafts',
          items: drafts.map((d) => ({
            id: `draft-${d.id}`,
            draftId: d.id,
            label: d.title,
            module: 'Draft',
            moduleId: (resolveModuleIdFromPath(d.createPath)?.replace('_', '-') as GlobalSearchItem['moduleId']) || 'platform',
            section: `${d.filledCount} unsaved field${d.filledCount === 1 ? '' : 's'} · Resume`,
            to: d.createPath,
            kind: 'draft',
            subscribed: true
          }))
        });
      }

      // 2. Pinned Favorites
      const pinnedItems = palettePrefs.pinnedPaths
        .map((path) => findCatalogItemByPath(path))
        .filter((item): item is GlobalSearchItem => Boolean(item && item.subscribed))
        .map((item) => ({ ...item, id: `pinned-${item.id}` }));
      if (pinnedItems.length > 0) {
        result.push({
          key: 'pinned-favorites',
          label: 'Pinned Favorites',
          items: pinnedItems
        });
      }

      // 3. Recent Pages (deduplicate against pinned? keep up to 4 recent)
      const recentItems = palettePrefs.recentPages
        .slice(0, 5)
        .map((r) => ({
          id: `recent-${r.path}`,
          label: r.label,
          module: r.module,
          moduleId: r.moduleId,
          section: r.section,
          to: r.path,
          kind: 'page' as const,
          subscribed: true
        }));
      if (recentItems.length > 0) {
        result.push({
          key: 'recent-pages',
          label: 'Recent Pages',
          items: recentItems
        });
      }

      // 4. Quick Commands
      result.push({
        key: 'quick-commands',
        label: 'Quick Commands',
        items: QUICK_COMMANDS.slice(0, 5)
      });

      return result;
    }

    const result: SearchPaletteSection[] = [];
    const matchedRecords = searchLiveRecords(q, 6);
    if (matchedRecords.length > 0) {
      result.push({
        key: 'live-records',
        label: 'Records',
        items: matchedRecords
      });
    }

    const matchedCommands = searchQuickCommands(q, 4);
    if (matchedCommands.length > 0) {
      result.push({
        key: 'commands',
        label: 'Commands',
        items: matchedCommands
      });
    }

    const matchedPages = searchGlobalCatalog(q, 10);
    if (matchedPages.length > 0) {
      result.push({
        key: 'pages',
        label: 'Pages & Modules',
        items: matchedPages
      });
    }

    return result;
  });

  const flatItems = computed<GlobalSearchItem[]>(() =>
    sections.value.flatMap((s) => s.items)
  );

  const totalSelectableCount = computed(
    () => (calcResult.value ? 1 : 0) + flatItems.value.length
  );

  const executeItem = (item: GlobalSearchItem, router: Router) => {
    if (item.kind === 'draft' && item.draftId) {
      const entry = parkedDraftMap.value.get(item.draftId);
      if (entry) {
        resumeParkedDraft(entry, router);
        return;
      }
    }

    if (item.kind === 'command' && item.commandId) {
      if (item.commandId === 'set-theme-dark') {
        setThemePreference('dark');
        return;
      }
      if (item.commandId === 'set-theme-light') {
        setThemePreference('light');
        return;
      }
      if (item.commandId === 'set-theme-system') {
        setThemePreference('system');
        return;
      }
      if (item.commandId === 'toggle-calendar') {
        setCalendarSystem(calendarSystem.value === 'GC' ? 'EC' : 'GC');
        return;
      }
      if (item.commandId === 'toggle-locale') {
        setLocale(locale.value === 'en' ? 'am' : 'en');
        return;
      }
      if (item.commandId === 'toggle-sidebar') {
        options.onToggleSidebar?.();
        return;
      }
    }

    if (!item.subscribed) {
      options.onUnsubscribedItem?.(item);
      return;
    }

    if (item.to && item.to !== '#cmd') {
      router.push(item.to);
    }
  };

  return {
    calcResult,
    sections,
    flatItems,
    totalSelectableCount,
    isPinnedFavorite,
    togglePinFavorite,
    executeItem
  };
}
