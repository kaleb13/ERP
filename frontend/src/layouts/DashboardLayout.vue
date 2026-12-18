<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { 
  Search, Command, Maximize, Minimize, Moon, Sun, Contrast, CalendarDays, Globe, Bell, ChevronDown, PanelLeft, X
} from 'lucide-vue-next';
import AppSidebar from '../components/AppSidebar.vue';
import BaseAvatar from '../components/BaseAvatar.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../components/BaseDropdownMenu.vue';
import GlobalSearchPopover from '../components/GlobalSearchPopover.vue';
import TopbarNotificationMenu from '../components/TopbarNotificationMenu.vue';
import TopbarProfileMenu from '../components/TopbarProfileMenu.vue';
import { useTheme } from '../composables/useTheme';
import { useFullscreen, useLocale } from '../composables/useFullscreen';
import { useToast } from '../composables/useToast';
import { getSavedScrollPosition, recordRecentPage, saveScrollPosition } from '../composables/useModuleState';
import { useCommandPalette } from '../composables/useCommandPalette';
import {
  getIsActiveFormDirty,
  isFormRoutePath,
  markDirectSaveIntent,
  markFormClean
} from '../composables/useUnsavedFormGuard';
import { useCalendarSystem } from '../utils/dateFormat';
import {
  findCatalogItemByPath,
  type GlobalSearchItem
} from '../utils/globalSearchCatalog';
import { type CalculationResult } from '../utils/quickCalculator';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

// Sidebar collapse state
const isSidebarCollapsed = ref(false);

const toggleSidebar = () => {
  isSidebarCollapsed.value = !isSidebarCollapsed.value;
};

// Global QMT Light / Dark & High-Contrast state
const { isDark, toggleTheme, isHighContrast, toggleContrast } = useTheme();
const handleToggleContrast = () => {
  toggleContrast();
};

// Fullscreen toggle (native browser Fullscreen API)
const { isFullscreen, toggleFullscreen } = useFullscreen();
const handleToggleFullscreen = async () => {
  const ok = await toggleFullscreen();
  if (!ok) {
    toast.warning('Fullscreen mode is blocked by your browser.');
  }
};

// Language selector dropdown
const { locale, setLocale } = useLocale();
const currentLanguageLabel = computed(() => (locale.value === 'am' ? 'አማርኛ' : 'English'));
const languageMenuItems = computed<DropdownMenuItem[]>(() => [
  { key: 'sec-lang', sectionLabel: 'Display Language' },
  {
    key: 'en',
    label: 'English (US)',
    selected: locale.value === 'en',
    onClick: () => {
      setLocale('en');
    }
  },
  {
    key: 'am',
    label: 'አማርኛ',
    selected: locale.value === 'am',
    onClick: () => {
      setLocale('am');
    }
  }
]);

// Global Calendar System switcher (GC / EC)
const { calendarSystem, setCalendarSystem } = useCalendarSystem();
const calendarMenuItems = computed<DropdownMenuItem[]>(() => [
  { key: 'sec-cal', sectionLabel: 'Calendar System' },
  {
    key: 'gc',
    label: 'Gregorian (GC)',
    selected: calendarSystem.value === 'GC',
    onClick: () => {
      setCalendarSystem('GC');
    }
  },
  {
    key: 'ec',
    label: 'Ethiopian (EC)',
    selected: calendarSystem.value === 'EC',
    onClick: () => {
      setCalendarSystem('EC');
    }
  }
]);

// Global quick-jump search across every module and page (⌘K / Ctrl+K)
const searchInputRef = ref<HTMLInputElement | null>(null);
const searchWrapRef = ref<HTMLElement | null>(null);
const globalSearch = ref('');
const isSearchOpen = ref(false);
const isSearchFocused = ref(false);
const activeSearchIdx = ref(0);

const {
  calcResult,
  sections: searchSections,
  flatItems: searchResults,
  totalSelectableCount,
  isPinnedFavorite,
  togglePinFavorite,
  executeItem: executePaletteItem
} = useCommandPalette(globalSearch, {
  onToggleSidebar: toggleSidebar,
  onUnsubscribedItem: (item) => {
    toast.info(`${item.label} is not subscribed in your deployment.`);
  }
});

const copyCalculationResult = async (calc: CalculationResult) => {
  try {
    await navigator.clipboard.writeText(calc.rawValue);
    toast.success(`Copied ${calc.formatted} to clipboard.`);
  } catch {
    toast.info(`Result: ${calc.formatted}`);
  }
  isSearchOpen.value = false;
  searchInputRef.value?.blur();
};

const navigateSearchItem = (item: GlobalSearchItem) => {
  globalSearch.value = '';
  isSearchOpen.value = false;
  searchInputRef.value?.blur();
  executePaletteItem(item, router);
};

const handleSearchKeydown = (e: KeyboardEvent) => {
  if (!isSearchOpen.value) return;
  if (e.key === 'Escape') {
    isSearchOpen.value = false;
    searchInputRef.value?.blur();
  } else if (e.key === 'ArrowDown') {
    e.preventDefault();
    if (totalSelectableCount.value > 0) {
      activeSearchIdx.value = (activeSearchIdx.value + 1) % totalSelectableCount.value;
    }
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    if (totalSelectableCount.value > 0) {
      activeSearchIdx.value =
        (activeSearchIdx.value - 1 + totalSelectableCount.value) % totalSelectableCount.value;
    }
  } else if (e.key === 'Enter') {
    if (calcResult.value && activeSearchIdx.value === 0) {
      e.preventDefault();
      copyCalculationResult(calcResult.value);
      return;
    }
    const pageIdx = activeSearchIdx.value - (calcResult.value ? 1 : 0);
    const chosen = searchResults.value[pageIdx];
    if (chosen) {
      e.preventDefault();
      navigateSearchItem(chosen);
    }
  }
};

const handleGlobalKeydown = (e: KeyboardEvent) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    searchInputRef.value?.focus();
    isSearchOpen.value = true;
    activeSearchIdx.value = 0;
  }
};

const handleSearchOutsideClick = (e: MouseEvent) => {
  if (isSearchOpen.value && searchWrapRef.value && !searchWrapRef.value.contains(e.target as Node)) {
    isSearchOpen.value = false;
  }
};

const pageContentRef = ref<HTMLElement | null>(null);
let scrollSaveTimer: ReturnType<typeof setTimeout> | null = null;

const handlePageScroll = () => {
  if (!pageContentRef.value) return;
  const top = pageContentRef.value.scrollTop;
  const targetPath = route.fullPath;
  if (scrollSaveTimer) clearTimeout(scrollSaveTimer);
  scrollSaveTimer = setTimeout(() => {
    saveScrollPosition(targetPath, top);
  }, 80);
};

const handleContentClickCapture = (e: MouseEvent) => {
  if (!isFormRoutePath(route.path)) return;
  const target = e.target as HTMLElement | null;
  const btn = target?.closest('button');
  if (!btn) return;
  if (btn.closest('.modal-backdrop, .erp-modal, .qmt-modal, .table-section-card')) return;
  const text = (btn.textContent || '').trim();
  if (/^(save|save draft|save as draft|save & submit|submit|create|update|request)$/i.test(text)) {
    markDirectSaveIntent(900);
  } else if (/^(clear|clear form|reset|undo change|undo changes)$/i.test(text)) {
    markFormClean();
  }
};

const handleBeforeUnload = (e: BeforeUnloadEvent) => {
  if (isFormRoutePath(route.path) && getIsActiveFormDirty()) {
    e.preventDefault();
    e.returnValue = '';
  }
};

watch(
  () => route.fullPath,
  async (newPath) => {
    const cleanPath = route.path;
    const match = findCatalogItemByPath(cleanPath);
    if (match && match.subscribed && match.kind !== 'create') {
      recordRecentPage({
        path: cleanPath,
        label: match.label,
        module: match.module,
        moduleId: match.moduleId,
        section: match.section
      });
    }
    await nextTick();
    requestAnimationFrame(() => {
      if (pageContentRef.value) {
        pageContentRef.value.scrollTop = getSavedScrollPosition(newPath);
      }
    });
  },
  { immediate: true }
);

onMounted(() => {
  window.addEventListener('keydown', handleGlobalKeydown);
  window.addEventListener('beforeunload', handleBeforeUnload);
  document.addEventListener('mousedown', handleSearchOutsideClick);
});

onUnmounted(() => {
  window.removeEventListener('keydown', handleGlobalKeydown);
  window.removeEventListener('beforeunload', handleBeforeUnload);
  document.removeEventListener('mousedown', handleSearchOutsideClick);
  if (scrollSaveTimer) clearTimeout(scrollSaveTimer);
});
</script>

<template>
  <div class="erp-layout">
    <!-- STANDALONE MODULAR APPSIDEBAR COMPONENT -->
    <AppSidebar v-model:collapsed="isSidebarCollapsed" />

    <!-- MAIN CONTENT -->
    <main class="main-wrapper">
      <!-- TOP BAR (Figma Node 4237:9495) -->
      <header class="topbar">
        <div class="topbar-left">
          <button 
            @click="toggleSidebar" 
            class="sidebar-toggle-btn" 
            :class="{ 'is-active': isSidebarCollapsed }"
            :title="isSidebarCollapsed ? 'Open sidebar' : 'Close sidebar'"
          >
            <PanelLeft :size="16" :stroke-width="1.6" />
          </button>
        </div>
        
        <div class="topbar-center">
          <div
            ref="searchWrapRef"
            class="search-wrap"
            @click="searchInputRef?.focus()"
          >
            <Search :size="15" :stroke-width="1.6" class="search-icon" />
            <input
              ref="searchInputRef"
              v-model="globalSearch"
              type="text"
              placeholder="Search Everything..."
              class="search-input"
              aria-label="Search Everything"
              @focus="isSearchFocused = true; isSearchOpen = true; activeSearchIdx = 0"
              @blur="isSearchFocused = false"
              @input="isSearchOpen = true; activeSearchIdx = 0"
              @keydown="handleSearchKeydown"
            />
            <button
              v-if="globalSearch"
              type="button"
              class="search-clear-btn"
              aria-label="Clear search"
              @click.stop="globalSearch = ''; activeSearchIdx = 0; searchInputRef?.focus()"
            >
              <X :size="14" />
            </button>
            <div
              v-if="!isSearchFocused && !isSearchOpen && !globalSearch"
              class="search-shortcut"
              title="Press ⌘K or Ctrl+K to search"
            >
              <Command :size="10" :stroke-width="2" class="shortcut-cmd-icon" />
              <span class="shortcut-key">K</span>
            </div>

            <GlobalSearchPopover
              v-if="isSearchOpen"
              :query="globalSearch"
              :sections="searchSections"
              :calc-result="calcResult"
              :is-pinned-favorite="isPinnedFavorite"
              v-model:active-index="activeSearchIdx"
              variant="topbar"
              @select-item="navigateSearchItem"
              @copy-calculation="copyCalculationResult"
              @toggle-pin="togglePinFavorite"
            />
          </div>
        </div>

        <div class="topbar-right">
          <button
            type="button"
            class="header-action-btn"
            :class="{ 'is-active': isFullscreen }"
            :title="isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'"
            :aria-label="isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'"
            :aria-pressed="isFullscreen"
            @click="handleToggleFullscreen"
          >
            <Minimize v-if="isFullscreen" :size="16" :stroke-width="1.6" />
            <Maximize v-else :size="16" :stroke-width="1.6" />
          </button>

          <button
            type="button"
            class="header-action-btn"
            :class="{ 'is-active': isDark }"
            :title="isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'"
            :aria-label="isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'"
            :aria-pressed="isDark"
            @click="toggleTheme"
          >
            <Sun v-if="isDark" :size="16" :stroke-width="1.6" />
            <Moon v-else :size="16" :stroke-width="1.6" />
          </button>

          <button
            type="button"
            class="header-action-btn"
            :class="{ 'is-active': isHighContrast }"
            :title="isHighContrast ? 'Disable High Contrast' : 'Enable High Contrast'"
            :aria-label="isHighContrast ? 'Disable High Contrast' : 'Enable High Contrast'"
            :aria-pressed="isHighContrast"
            @click="handleToggleContrast"
          >
            <Contrast :size="16" :stroke-width="1.6" />
          </button>

          <BaseDropdownMenu :items="languageMenuItems" align="right" min-width="184px">
            <template #trigger="{ toggle, isOpen }">
              <button
                type="button"
                class="header-lang-btn"
                :class="{ 'is-active': isOpen }"
                title="Language"
                aria-label="Select display language"
                :aria-expanded="isOpen"
                @click="toggle"
              >
                <Globe :size="15" :stroke-width="1.6" class="lang-btn-icon" />
                <span class="lang-btn-label">{{ currentLanguageLabel }}</span>
              </button>
            </template>
          </BaseDropdownMenu>

          <BaseDropdownMenu :items="calendarMenuItems" align="right" min-width="184px">
            <template #trigger="{ toggle, isOpen }">
              <button
                type="button"
                class="header-action-btn header-calendar-btn"
                :class="{ 'is-active': isOpen }"
                :title="calendarSystem === 'GC' ? 'Calendar: Gregorian (GC)' : 'Calendar: Ethiopian (EC)'"
                aria-label="Select calendar system"
                :aria-expanded="isOpen"
                @click="toggle"
              >
                <CalendarDays :size="16" :stroke-width="1.6" />
                <span class="calendar-system-badge">{{ calendarSystem }}</span>
              </button>
            </template>
          </BaseDropdownMenu>

          <TopbarNotificationMenu align="right">
            <template #trigger="{ toggle, isOpen, unreadCount }">
              <button
                type="button"
                class="header-action-btn relative"
                :class="{ 'is-active': isOpen }"
                title="Notifications"
                aria-label="Open notifications"
                :aria-expanded="isOpen"
                @click="toggle"
              >
                <Bell :size="16" :stroke-width="1.6" />
                <span v-if="unreadCount > 0" class="notification-badge">{{ unreadCount }}</span>
              </button>
            </template>
          </TopbarNotificationMenu>
          
          <div class="topbar-divider"></div>
          
          <TopbarProfileMenu
            name="Marta Tadesse Bekele"
            role="Super Admin"
            email="martatadesse@haleta.com"
            align="right"
          >
            <template #trigger="{ toggle, isOpen }">
              <button
                type="button"
                class="profile-wrapper"
                :class="{ 'is-open': isOpen }"
                aria-label="Open profile menu"
                :aria-expanded="isOpen"
                @click="toggle"
              >
                <BaseAvatar
                  src="https://i.pravatar.cc/100?img=5"
                  name="Marta Tadesse Bekele"
                  size="sm"
                  status="online"
                />
                <div class="profile-identity-col">
                  <span class="profile-name-text">Marta Tadesse Bekele</span>
                  <span class="profile-role-text">Super Admin</span>
                </div>
                <ChevronDown :size="14" :stroke-width="1.6" class="profile-chevron" :class="{ 'is-rotated': isOpen }" />
              </button>
            </template>
          </TopbarProfileMenu>
        </div>
      </header>

      <!-- PAGE CONTENT AREA -->
      <div
        ref="pageContentRef"
        class="page-content"
        @scroll="handlePageScroll"
        @click.capture="handleContentClickCapture"
      >
        <slot></slot>
      </div>
    </main>
  </div>
</template>

<style scoped>
.erp-layout {
  display: flex;
  height: 100vh;
  height: 100dvh;
  width: 100%;
  max-width: 100vw;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  overflow: hidden;
  font-family: var(--qmt-font-family-sans);
}

/* MAIN CONTENT */
.main-wrapper { 
  flex: 1; 
  display: flex; 
  flex-direction: column; 
  height: 100%;
  max-height: 100vh;
  max-height: 100dvh;
  min-width: 0;
  min-height: 0;
  overflow: hidden; 
  background-color: var(--alias-color-background-surface-elevated, #ffffff); 
}

/* TOP BAR (Figma Node 4237:9495) */
.topbar {
  height: 60px;
  min-height: 60px;
  max-height: 60px;
  flex-shrink: 0;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px var(--alias-spacing-3xl, 24px);
  z-index: 50;
  box-sizing: border-box;
}

.topbar-left {
  display: flex;
  align-items: center;
}

.sidebar-toggle-btn {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  border: none;
  color: var(--alias-color-icon-tertiary, #737373);
  cursor: pointer;
  width: 34px;
  height: 34px;
  border-radius: 9999px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s ease;
  position: relative;
}
.sidebar-toggle-btn:hover,
.sidebar-toggle-btn.is-active {
  background-color: var(--alias-color-background-active, #e5e5e5);
  color: var(--alias-color-icon-secondary, #404040);
}

.topbar-center {
  flex: 1;
  display: flex;
  justify-content: center;
  padding: 0 var(--alias-spacing-4xl, 32px);
}

.search-wrap {
  position: relative;
  width: 100%;
  max-width: 500px;
  height: 36px;
  display: flex;
  align-items: center;
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-full, 9999px);
  padding: 0 14px;
  gap: var(--alias-spacing-md, 8px);
  box-sizing: border-box;
  transition: border-color 0.15s ease, box-shadow 0.15s ease, background-color 0.15s ease;
}
.search-wrap:focus-within {
  border-color: var(--alias-color-border-primary, #d4d4d4);
  box-shadow: 0 1px 2px var(--qmt-color-shadow-faint, rgba(10, 13, 18, 0.05));
}

.search-clear-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 6px;
  border: none;
  background: transparent;
  color: var(--alias-color-icon-tertiary, #737373);
  cursor: pointer;
  flex-shrink: 0;
}
.search-clear-btn:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-icon-secondary, #404040);
}

.search-icon {
  color: var(--alias-color-icon-tertiary, #737373);
  flex-shrink: 0;
  transition: color 0.15s ease;
}
.search-wrap:focus-within .search-icon {
  color: var(--alias-color-icon-secondary, #404040);
}

.search-input {
  flex: 1;
  border: none;
  outline: none;
  font-size: var(--alias-font-size-xs, 12px);
  line-height: var(--alias-line-height-xs, 18px);
  color: var(--alias-color-text-secondary, #404040);
  background: transparent;
  padding: 0;
  margin: 0;
}
.search-input::placeholder {
  color: var(--alias-color-text-tertiary, #737373);
}

.search-shortcut {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-sm, 6px);
  height: 20px;
  padding: 0 5px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 2px;
  color: var(--alias-color-text-tertiary, #737373);
  font-family: var(--qmt-font-family-sans);
  user-select: none;
  flex-shrink: 0;
  box-sizing: border-box;
}

.shortcut-cmd-icon {
  width: 10px;
  height: 10px;
  color: currentColor;
  flex-shrink: 0;
  display: block;
}

.shortcut-key {
  font-size: var(--qmt-font-size-xs, 12px);
  font-weight: 500;
  height: 10px;
  line-height: 10px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.topbar-right {
  display: flex;
  align-items: center;
  gap: var(--alias-spacing-sm, 6px);
}

.header-action-btn {
  background: transparent;
  border: none;
  color: var(--alias-color-icon-tertiary, #737373);
  cursor: pointer;
  width: 34px;
  height: 34px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--alias-radius-full, 9999px);
  transition: all 0.15s ease;
  position: relative;
  padding: 0;
}
.header-action-btn:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-icon-secondary, #404040);
}
.header-action-btn.is-active {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-icon-secondary, #404040);
}

.header-lang-btn {
  display: inline-flex;
  align-items: center;
  gap: var(--alias-spacing-sm, 6px);
  height: 34px;
  padding: 0 10px;
  border: none;
  border-radius: var(--alias-radius-lg, 8px);
  background: transparent;
  color: var(--alias-color-text-tertiary, #737373);
  font-family: var(--qmt-font-family-sans);
  font-size: var(--qmt-font-size-xs, 12px);
  font-weight: 500;
  line-height: 18px;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
  white-space: nowrap;
}
.header-lang-btn:hover,
.header-lang-btn.is-active {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-secondary, #404040);
}
.lang-btn-icon {
  color: var(--alias-color-icon-tertiary, #737373);
  flex-shrink: 0;
  transition: color 0.15s ease;
}
.header-lang-btn:hover .lang-btn-icon,
.header-lang-btn.is-active .lang-btn-icon {
  color: var(--alias-color-icon-secondary, #404040);
}
.lang-btn-label {
  color: inherit;
}

.header-calendar-btn {
  margin-right: 4px;
}

.calendar-system-badge {
  position: absolute;
  top: 1px;
  right: -4px;
  min-width: 20px;
  height: 15px;
  padding: 0 4px;
  border-radius: var(--alias-radius-sm, 4px);
  background-color: var(--alias-color-background-hover, #f5f5f5);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  color: var(--alias-color-text-tertiary, #737373);
  font-family: var(--qmt-font-family-sans);
  font-size: var(--qmt-font-size-xs, 12px);
  font-weight: 600;
  line-height: 1;
  letter-spacing: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  transition: color 0.15s ease;
}
.header-calendar-btn:hover .calendar-system-badge,
.header-calendar-btn.is-active .calendar-system-badge {
  color: var(--alias-color-text-secondary, #404040);
}
.header-action-btn.is-theme-dark {
  color: var(--alias-color-icon-warning, #ffb900);
}
.header-action-btn.is-theme-dark:hover {
  background-color: var(--alias-color-background-hover, #262626);
  color: var(--alias-color-text-warning, #ffd230);
}

.notification-badge {
  position: absolute;
  top: 2px;
  left: 16px;
  background-color: var(--qmt-badge-solid-error-bg, #c10007);
  color: #ffffff;
  font-size: var(--qmt-font-size-xs, 12px);
  font-weight: 600;
  line-height: 1;
  min-width: 16px;
  height: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 9999px;
  padding: 0 4px;
  box-sizing: border-box;
}

.topbar-divider {
  width: 1px;
  height: 20px;
  background-color: var(--alias-color-border-subtle, #e5e5e5);
  margin: 0 var(--alias-spacing-xl, 16px);
}

.profile-wrapper {
  display: flex;
  align-items: center;
  gap: var(--alias-spacing-md, 8px);
  cursor: pointer;
  padding: 4px 8px;
  border: none;
  background: transparent;
  font-family: inherit;
  border-radius: 8px;
  transition: background-color 0.15s ease;
}
.profile-wrapper:hover,
.profile-wrapper.is-open {
  background-color: var(--alias-color-background-hover, #f5f5f5);
}
.profile-wrapper:hover .profile-chevron,
.profile-wrapper.is-open .profile-chevron {
  color: var(--alias-color-icon-secondary, #404040);
}
.profile-chevron.is-rotated {
  transform: rotate(180deg);
}

.avatar-container {
  position: relative;
  display: flex;
  width: 32px;
  height: 32px;
  flex-shrink: 0;
}

.avatar-img {
  width: 32px;
  height: 32px;
  border-radius: var(--alias-radius-full, 9999px);
  object-fit: cover;
}

.status-indicator {
  position: absolute;
  bottom: 0;
  right: 0;
  width: 8px;
  height: 8px;
  background-color: var(--qmt-avatar-status-online, #12b76a);
  border: 1.5px solid var(--alias-color-background-surface-elevated, #ffffff);
  border-radius: 4px;
}

.profile-identity-col {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  gap: 1px;
  min-width: 0;
}

.profile-name-text {
  font-size: var(--alias-font-size-xs, 12px);
  font-weight: 500;
  line-height: 15px;
  color: var(--alias-color-text-secondary, #404040);
  white-space: nowrap;
}

.profile-role-text {
  font-size: 10.5px;
  font-weight: 400;
  line-height: 13px;
  color: var(--alias-color-text-tertiary, #737373);
  white-space: nowrap;
}

.profile-chevron {
  color: var(--alias-color-icon-tertiary, #737373);
  flex-shrink: 0;
  transition: color 0.15s ease;
}

/* PAGE CONTENT */
.page-content { 
  flex: 1; 
  min-height: 0; 
  overflow-y: auto; 
  overflow-x: hidden; 
  padding-top: var(--alias-spacing-2xl, 20px);
  padding-bottom: var(--alias-spacing-4xl, 32px);
  padding-left: var(--alias-spacing-3xl, 24px);
  padding-right: var(--alias-spacing-3xl, 24px);
  background-color: var(--alias-color-background-surface-elevated, #ffffff); 
}
.page-content > :deep(*) {
  background-color: transparent !important;
}

/* Custom sleek scrollbars for independent scrolling areas */
.page-content::-webkit-scrollbar {
  width: 6px;
  height: 6px;
}

.page-content::-webkit-scrollbar-track {
  background: transparent;
}

.page-content::-webkit-scrollbar-thumb {
  background-color: var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 9999px;
}

.page-content::-webkit-scrollbar-thumb:hover {
  background-color: var(--alias-color-border-primary, #d4d4d4);
}

.page-content {
  scrollbar-width: thin;
  scrollbar-color: var(--alias-color-border-subtle, #e5e5e5) transparent;
}
</style>
