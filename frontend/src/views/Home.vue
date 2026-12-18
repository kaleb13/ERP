<script setup lang="ts">
import { ref, computed, nextTick, onMounted, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';
import { 
  Box, ShoppingCart, Users, Calculator, 
  Settings, Sliders, Building2, Search, Maximize, Minimize, Moon, Sun, Contrast, CalendarDays, Globe,
  Bell, ChevronDown, Check, Lock, X, Gauge
} from 'lucide-vue-next';
import BaseTabs from '../components/BaseTabs.vue';
import BaseBadge from '../components/BaseBadge.vue';
import BaseAvatar from '../components/BaseAvatar.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../components/BaseDropdownMenu.vue';
import AppButton from '../components/AppButton.vue';
import GlobalSearchPopover from '../components/GlobalSearchPopover.vue';
import TopbarNotificationMenu from '../components/TopbarNotificationMenu.vue';
import TopbarProfileMenu from '../components/TopbarProfileMenu.vue';
import { useTheme } from '../composables/useTheme';
import { useFullscreen, useLocale } from '../composables/useFullscreen';
import { useToast } from '../composables/useToast';
import { getModuleTargetRoute, resolveModuleIdFromPath } from '../composables/useModuleState';
import { useCommandPalette } from '../composables/useCommandPalette';
import { useCalendarSystem } from '../utils/dateFormat';
import { type GlobalSearchItem } from '../utils/globalSearchCatalog';
import { type CalculationResult } from '../utils/quickCalculator';

const router = useRouter();
const { isDark, toggleTheme, isHighContrast, toggleContrast } = useTheme();
const { isFullscreen, toggleFullscreen } = useFullscreen();
const { locale, setLocale } = useLocale();
const { calendarSystem, setCalendarSystem } = useCalendarSystem();
const { toast } = useToast();

const handleToggleFullscreen = async () => {
  const ok = await toggleFullscreen();
  if (!ok) {
    toast.warning('Fullscreen mode is blocked by your browser.');
  }
};

const handleToggleContrast = () => {
  toggleContrast();
};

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

// Active tab filter
const activeFilter = ref<'all' | 'subscribed' | 'unsubscribed'>('all');

// Search query across modules and pages
const searchQuery = ref('');
const heroSearchWrapRef = ref<HTMLElement | null>(null);
const heroSearchInputRef = ref<HTMLInputElement | null>(null);
const mobileTopSearchWrapRef = ref<HTMLElement | null>(null);
const mobileTopSearchInputRef = ref<HTMLInputElement | null>(null);
const isHeroSearchOpen = ref(false);
const isMobileTopSearchActive = ref(false);
const activeHeroSearchIdx = ref(0);

const openMobileTopSearch = async () => {
  isMobileTopSearchActive.value = true;
  isHeroSearchOpen.value = true;
  activeHeroSearchIdx.value = 0;
  await nextTick();
  mobileTopSearchInputRef.value?.focus();
};

const closeMobileTopSearch = () => {
  isMobileTopSearchActive.value = false;
  isHeroSearchOpen.value = false;
  mobileTopSearchInputRef.value?.blur();
};

const {
  calcResult: heroCalcResult,
  sections: heroSearchSections,
  flatItems: heroSearchResults,
  totalSelectableCount: heroTotalSelectable,
  isPinnedFavorite,
  togglePinFavorite,
  executeItem: executeHeroPaletteItem
} = useCommandPalette(searchQuery, {
  onUnsubscribedItem: (item) => {
    openUpgradeModal({
      title: item.label,
      desc: `${item.label} (${item.module}) is not subscribed in your current Haleta ERP deployment.`
    });
  }
});

const copyHeroCalculation = async (calc: CalculationResult) => {
  try {
    await navigator.clipboard.writeText(calc.rawValue);
    toast.success(`Copied ${calc.formatted} to clipboard.`);
  } catch {
    toast.info(`Result: ${calc.formatted}`);
  }
  isHeroSearchOpen.value = false;
  isMobileTopSearchActive.value = false;
  heroSearchInputRef.value?.blur();
  mobileTopSearchInputRef.value?.blur();
};

const selectHeroSearchItem = (item: GlobalSearchItem) => {
  isHeroSearchOpen.value = false;
  isMobileTopSearchActive.value = false;
  heroSearchInputRef.value?.blur();
  mobileTopSearchInputRef.value?.blur();
  searchQuery.value = '';
  executeHeroPaletteItem(item, router);
};

const handleHeroSearchKeydown = (e: KeyboardEvent) => {
  if (!isHeroSearchOpen.value) return;
  if (e.key === 'Escape') {
    isHeroSearchOpen.value = false;
    isMobileTopSearchActive.value = false;
    heroSearchInputRef.value?.blur();
    mobileTopSearchInputRef.value?.blur();
  } else if (e.key === 'ArrowDown') {
    e.preventDefault();
    if (heroTotalSelectable.value > 0) {
      activeHeroSearchIdx.value =
        (activeHeroSearchIdx.value + 1) % heroTotalSelectable.value;
    }
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    if (heroTotalSelectable.value > 0) {
      activeHeroSearchIdx.value =
        (activeHeroSearchIdx.value - 1 + heroTotalSelectable.value) %
        heroTotalSelectable.value;
    }
  } else if (e.key === 'Enter') {
    if (heroCalcResult.value && activeHeroSearchIdx.value === 0) {
      e.preventDefault();
      copyHeroCalculation(heroCalcResult.value);
      return;
    }
    const pageIdx = activeHeroSearchIdx.value - (heroCalcResult.value ? 1 : 0);
    const chosen = heroSearchResults.value[pageIdx];
    if (chosen) {
      e.preventDefault();
      selectHeroSearchItem(chosen);
    }
  }
};

const handleHeroOutsideClick = (e: MouseEvent) => {
  const target = e.target as Node;
  const insideDesktop = heroSearchWrapRef.value?.contains(target);
  const insideMobile = mobileTopSearchWrapRef.value?.contains(target);
  if ((isHeroSearchOpen.value || isMobileTopSearchActive.value) && !insideDesktop && !insideMobile) {
    isHeroSearchOpen.value = false;
    isMobileTopSearchActive.value = false;
  }
};

onMounted(() => {
  document.addEventListener('mousedown', handleHeroOutsideClick);
});

onUnmounted(() => {
  document.removeEventListener('mousedown', handleHeroOutsideClick);
});

const showToast = (message: string, type: 'success' | 'info' | 'warning' = 'success') => {
  toast[type](message);
};

// Modal for locked modules
const isModalOpen = ref(false);
const selectedModule = ref<{ title: string; desc: string } | null>(null);

const openUpgradeModal = (mod: { title: string; desc: string }) => {
  selectedModule.value = mod;
  isModalOpen.value = true;
};

const closeUpgradeModal = () => {
  isModalOpen.value = false;
  selectedModule.value = null;
};

// Module list using QMT semantic icon and surface tokens
const sections = ref([
  {
    title: 'Operations & Supply Chain',
    id: 'operations_supply',
    modules: [
      { 
        id: 'inventory', 
        title: 'Inventory', 
        desc: 'Tracks stock levels, movements, and warehouse operations across facilities.', 
        icon: Box, 
        iconColor: 'var(--alias-color-icon-brand, #0B529C)',
        iconBg: 'var(--alias-color-background-brand-blue-surface, #F1F7FE)',
        subscribed: true, 
        route: '/inventory/stock-summary' 
      },
      { 
        id: 'procurement', 
        title: 'Procurement', 
        desc: 'Manage spend categories, purchase methods, requisitions, sourcing, and supplier compliance.', 
        icon: ShoppingCart, 
        iconColor: 'var(--alias-color-icon-success, #009966)',
        iconBg: 'var(--alias-color-background-success-surface, #ECFDF5)',
        subscribed: true,
        route: '/procurement/dashboard'
      },
      { 
        id: 'accounting', 
        title: 'Accounting', 
        desc: 'General ledger, chart of accounts, journal entries, payables, receivables, and financial statements.', 
        icon: Calculator, 
        iconColor: 'var(--qmt-badge-indigo-icon, #4F46E5)',
        iconBg: 'var(--qmt-badge-indigo-bg, #EEF2FF)',
        subscribed: false 
      }
    ]
  },
  {
    title: 'Workforce & Corporate Governance',
    id: 'workforce_governance',
    modules: [
      { 
        id: 'hr', 
        title: 'Human Resources', 
        desc: 'Manage organizational structure, job architecture, positions, and workforce movements.', 
        icon: Users, 
        iconColor: 'var(--alias-color-text-accent-primary-default, #8200DB)',
        iconBg: 'var(--alias-color-background-accent-primary-surface-default, #FAF5FF)',
        subscribed: true,
        route: '/hr/employees' 
      },
      { 
        id: 'pms', 
        title: 'Performance Management', 
        desc: 'Manage performance periods, balanced scorecards, action plans, measure actuals, reviews, and feedback.', 
        icon: Gauge, 
        iconColor: 'var(--alias-color-icon-warning, #E17100)',
        iconBg: 'var(--alias-color-background-warning-surface, #FFFBEB)',
        subscribed: true,
        route: '/pms/periods' 
      }
    ]
  },
  {
    title: 'Platform Configuration',
    id: 'platform_config',
    isCustom: true,
    modules: [
      { 
        id: 'company_setup', 
        title: 'Company Setup', 
        desc: 'Configure business entities, branches, fiscal calendars, and organizational hierarchies.', 
        icon: Building2, 
        iconColor: 'var(--alias-color-icon-tertiary, #737373)',
        iconBg: 'var(--alias-color-background-hover, #F5F5F5)',
        subscribed: true,
        route: '/company-setup/entities'
      },
      { 
        id: 'sys_config', 
        title: 'System Configuration', 
        desc: 'The control tower: access controls, security roles, permissions, and audit logs.', 
        icon: Sliders, 
        iconColor: 'var(--alias-color-icon-tertiary, #737373)',
        iconBg: 'var(--alias-color-background-hover, #F5F5F5)',
        subscribed: false
      },
      { 
        id: 'settings', 
        title: 'Settings', 
        desc: 'System customization, application parameters, themes, and notification rules.', 
        icon: Settings, 
        iconColor: 'var(--alias-color-icon-tertiary, #737373)',
        iconBg: 'var(--alias-color-background-hover, #F5F5F5)',
        subscribed: false
      }
    ]
  }
]);

// Summary metrics
const totalCount = computed(() => {
  return sections.value.reduce((acc, s) => acc + s.modules.length, 0);
});

const subscribedCount = computed(() => {
  return sections.value.reduce((acc, s) => acc + s.modules.filter(m => m.subscribed).length, 0);
});

// Filter tabs for toolbar
const filterTabs = computed(() => [
  { id: 'all' as const, label: 'All', count: totalCount.value },
  { id: 'subscribed' as const, label: 'Subscribed', count: subscribedCount.value },
  { id: 'unsubscribed' as const, label: 'Not Subscribed', count: totalCount.value - subscribedCount.value }
]);

// Filtered sections and modules
const filteredSections = computed(() => {
  return sections.value.map(section => {
    let filteredMods = section.modules;

    // Filter by tab
    if (activeFilter.value === 'subscribed') {
      filteredMods = filteredMods.filter(m => m.subscribed);
    } else if (activeFilter.value === 'unsubscribed') {
      filteredMods = filteredMods.filter(m => !m.subscribed);
    }

    // Filter by search query
    if (searchQuery.value.trim() !== '') {
      const q = searchQuery.value.toLowerCase();
      filteredMods = filteredMods.filter(m => 
        m.title.toLowerCase().includes(q) || 
        m.desc.toLowerCase().includes(q)
      );
    }

    return {
      ...section,
      modules: filteredMods
    };
  }).filter(section => section.modules.length > 0);
});

// Counts for categories
const getCategoryCountText = (section: any) => {
  const total = section.modules.length;
  const subscribed = section.modules.filter((m: any) => m.subscribed).length;
  return `${subscribed}/${total} subscribed`;
};

// Handle module card click
const handleModuleClick = (mod: any) => {
  if (mod.subscribed && mod.route) {
    const targetModId = resolveModuleIdFromPath(mod.route);
    router.push(targetModId ? getModuleTargetRoute(targetModId, mod.route) : mod.route);
  } else {
    openUpgradeModal(mod);
  }
};
</script>

<template>
  <div class="home-portal">
    <!-- BLUE HERO HEADER SECTION -->
    <div class="hero-section">
      <!-- Transparent Top Bar -->
      <header class="home-topbar" :class="{ 'is-mobile-searching': isMobileTopSearchActive }">
        <div class="topbar-left">
          <div class="logo-box-portal">
            <img
              src="../assets/haleta-logo-white.svg"
              alt="Haleta ERP logo"
              class="logo-mark-portal"
            />
          </div>
          <div class="brand-info-portal">
            <h1 class="brand-title-portal">Haleta ERP</h1>
            <p class="brand-subtitle-portal">Enterprise Portal</p>
          </div>
        </div>

        <!-- Mobile Topbar Search Field (Activated by Search Icon in Top Header) -->
        <div
          v-if="isMobileTopSearchActive"
          ref="mobileTopSearchWrapRef"
          class="home-mobile-search-bar home-mobile-only"
        >
          <Search :size="16" class="home-mobile-search-icon" />
          <input
            ref="mobileTopSearchInputRef"
            v-model="searchQuery"
            type="text"
            placeholder="Search modules, pages & records..."
            class="home-mobile-search-input"
            aria-label="Search Everything"
            @focus="isHeroSearchOpen = true; activeHeroSearchIdx = 0"
            @input="isHeroSearchOpen = true; activeHeroSearchIdx = 0"
            @keydown="handleHeroSearchKeydown"
          />
          <button
            type="button"
            class="home-mobile-search-close"
            @click="closeMobileTopSearch"
          >
            Close
          </button>

          <GlobalSearchPopover
            v-if="isHeroSearchOpen && (heroCalcResult || heroSearchSections.length > 0)"
            :query="searchQuery"
            :sections="heroSearchSections"
            :calc-result="heroCalcResult"
            :is-pinned-favorite="isPinnedFavorite"
            v-model:active-index="activeHeroSearchIdx"
            variant="topbar"
            @select-item="selectHeroSearchItem"
            @copy-calculation="copyHeroCalculation"
            @toggle-pin="togglePinFavorite"
          />
        </div>

        <div class="topbar-right" data-tour="home-topbar-tools">
          <button
            type="button"
            class="btn-icon-portal home-mobile-only"
            title="Search Everything"
            aria-label="Search Everything"
            @click="openMobileTopSearch"
          >
            <Search :size="18" />
          </button>
          <button
            type="button"
            class="btn-icon-portal"
            :class="{ 'is-active': isFullscreen }"
            :title="isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'"
            :aria-label="isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'"
            :aria-pressed="isFullscreen"
            @click="handleToggleFullscreen"
          >
            <Minimize v-if="isFullscreen" :size="18" />
            <Maximize v-else :size="18" />
          </button>
          <button
            type="button"
            class="btn-icon-portal"
            :title="isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'"
            :aria-label="isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'"
            :aria-pressed="isDark"
            @click="toggleTheme"
          >
            <Sun v-if="isDark" :size="18" />
            <Moon v-else :size="18" />
          </button>
          <button
            type="button"
            class="btn-icon-portal home-desktop-only"
            :class="{ 'is-active': isHighContrast }"
            :title="isHighContrast ? 'Disable High Contrast' : 'Enable High Contrast'"
            :aria-label="isHighContrast ? 'Disable High Contrast' : 'Enable High Contrast'"
            :aria-pressed="isHighContrast"
            @click="handleToggleContrast"
          >
            <Contrast :size="18" />
          </button>
          <BaseDropdownMenu :items="languageMenuItems" align="right" min-width="184px" class="home-desktop-only">
            <template #trigger="{ toggle, isOpen }">
              <button
                type="button"
                class="btn-lang-portal"
                :class="{ 'is-active': isOpen }"
                title="Language"
                aria-label="Select display language"
                :aria-expanded="isOpen"
                @click="toggle"
              >
                <Globe :size="16" class="portal-lang-icon" />
                <span>{{ currentLanguageLabel }}</span>
              </button>
            </template>
          </BaseDropdownMenu>
          <BaseDropdownMenu :items="calendarMenuItems" align="right" min-width="184px" class="home-desktop-only">
            <template #trigger="{ toggle, isOpen }">
              <button
                type="button"
                class="btn-icon-portal relative mr-1"
                :class="{ 'is-active': isOpen }"
                :title="calendarSystem === 'GC' ? 'Calendar: Gregorian (GC)' : 'Calendar: Ethiopian (EC)'"
                aria-label="Select calendar system"
                :aria-expanded="isOpen"
                @click="toggle"
              >
                <CalendarDays :size="18" />
                <span class="portal-calendar-badge">{{ calendarSystem }}</span>
              </button>
            </template>
          </BaseDropdownMenu>
          <TopbarNotificationMenu align="right">
            <template #trigger="{ toggle, isOpen, unreadCount }">
              <button
                type="button"
                class="btn-icon-portal relative mr-2"
                :class="{ 'is-active': isOpen }"
                title="Notifications"
                aria-label="Open notifications"
                :aria-expanded="isOpen"
                @click="toggle"
              >
                <Bell :size="18" />
                <span v-if="unreadCount > 0" class="notification-badge-portal">{{ unreadCount }}</span>
              </button>
            </template>
          </TopbarNotificationMenu>
          
          <div class="topbar-separator-portal home-desktop-only"></div>
          
          <TopbarProfileMenu
            name="Marta Tadesse Bekele"
            role="Super Admin"
            email="martatadesse@haleta.com"
            align="right"
          >
            <template #trigger="{ toggle, isOpen }">
              <button
                type="button"
                class="profile-wrapper-portal"
                :class="{ 'is-open': isOpen }"
                aria-label="Open profile menu"
                :aria-expanded="isOpen"
                @click="toggle"
              >
                <BaseAvatar
                  src="https://i.pravatar.cc/100?img=5"
                  name="Marta Tadesse Bekele"
                  size="xs"
                  status="online"
                />
                <div class="profile-info-text-portal home-desktop-only">
                  <span class="profile-name-text-portal">Marta Tadesse Bekele</span>
                  <span class="profile-role-text-portal">Super Admin</span>
                </div>
                <ChevronDown :size="14" class="profile-chevron-portal home-desktop-only" :class="{ 'is-rotated': isOpen }" />
              </button>
            </template>
          </TopbarProfileMenu>
        </div>
      </header>

      <!-- Welcome Hero Details -->
      <div class="welcome-container">
        <h2 class="welcome-title">Welcome to Haleta ERP</h2>
        <p class="welcome-subtitle">Select an available operational module to get started.</p>
        
        <!-- Search bar inside hero (searches every module and page) -->
        <div ref="heroSearchWrapRef" class="search-box-wrapper" data-tour="home-search">
          <Search class="search-icon-hero" :size="18" />
          <input
            ref="heroSearchInputRef"
            v-model="searchQuery"
            type="text"
            placeholder="Search Everything..."
            class="search-input-hero"
            aria-label="Search Everything"
            @focus="isHeroSearchOpen = true; activeHeroSearchIdx = 0"
            @input="isHeroSearchOpen = true; activeHeroSearchIdx = 0"
            @keydown="handleHeroSearchKeydown"
          />
          <button
            v-if="searchQuery"
            type="button"
            class="hero-search-clear-btn"
            aria-label="Clear search"
            @click="searchQuery = ''; activeHeroSearchIdx = 0; heroSearchInputRef?.focus()"
          >
            <X :size="15" />
          </button>

          <GlobalSearchPopover
            v-if="isHeroSearchOpen && (heroCalcResult || heroSearchSections.length > 0)"
            :query="searchQuery"
            :sections="heroSearchSections"
            :calc-result="heroCalcResult"
            :is-pinned-favorite="isPinnedFavorite"
            v-model:active-index="activeHeroSearchIdx"
            variant="hero"
            @select-item="selectHeroSearchItem"
            @copy-calculation="copyHeroCalculation"
            @toggle-pin="togglePinFavorite"
          />
        </div>
      </div>
    </div>

    <!-- MAIN BODY -->
    <div class="portal-body">
      <div class="portal-container">
        <!-- Toolbar Filters -->
        <div class="toolbar-section" data-tour="home-tabs">
          <BaseTabs v-model="activeFilter" :tabs="filterTabs" />
          
          <div class="subscribed-summary">
            <span class="summary-text">{{ subscribedCount }} of {{ totalCount }} modules subscribed</span>
          </div>
        </div>

        <!-- MODULE SECTIONS GRID -->
        <div class="modules-grid-wrapper">
          <div 
            v-for="(section, sectionIdx) in filteredSections" 
            :key="section.title" 
            class="section-group"
          >
            <!-- Category Title Header -->
            <div class="section-header">
              <h3 class="section-title">
                <span>{{ section.title }}</span>
                <span class="section-count-text">{{ getCategoryCountText(section) }}</span>
              </h3>
            </div>

            <!-- Cards Container -->
            <div class="cards-grid" :data-tour="sectionIdx === 0 ? 'home-modules' : undefined">
              <div 
                v-for="mod in section.modules" 
                :key="mod.id" 
                :class="['module-card', { 'unsubscribed-card': !mod.subscribed, 'subscribed-card': mod.subscribed }]"
                @click="handleModuleClick(mod)"
              >
                <!-- Card Inner Header -->
                <div class="card-header-row">
                  <div class="card-icon-box" :style="{ backgroundColor: mod.iconBg }">
                    <component :is="mod.icon" :size="20" :style="{ color: mod.iconColor }" />
                  </div>
                  <div v-if="!mod.subscribed" class="card-lock-indicator" title="Not Subscribed">
                    <Lock :size="15" class="lock-icon-muted" />
                  </div>
                </div>

                <!-- Card Content -->
                <div class="card-details">
                  <h4 class="card-title">{{ mod.title }}</h4>
                  <p class="card-desc">{{ mod.desc }}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- FOOTER -->
    <footer class="portal-footer">
      <div class="footer-links">
        <span>© 2026 Haleta Systems. All rights reserved.</span>
        <span class="separator">|</span>
        <a href="#" @click.prevent="showToast('Contacting Haleta Enterprise Support...', 'info')">Contact Us</a>
        <span class="separator">|</span>
        <a href="#" @click.prevent="showToast('Loading Privacy Policy...', 'info')">Privacy Policy</a>
        <span class="separator">|</span>
        <a href="#" @click.prevent="showToast('Loading Terms of Service...', 'info')">Terms of Service</a>
      </div>
    </footer>

    <!-- LOCKED MODULE MODAL -->
    <div v-if="isModalOpen" class="modal-overlay" @click.self="closeUpgradeModal">
      <div class="modal-card">
        <div class="modal-card-body">
          <div class="modal-close-wrap">
            <AppButton
              variant="tertiary-gray"
              size="sm"
              :iconOnly="true"
              title="Close"
              aria-label="Close modal"
              @click="closeUpgradeModal"
            >
              <X :size="16" />
            </AppButton>
          </div>

          <div class="modal-icon-header">
            <div class="locked-badge-icon">
              <Lock :size="24" class="lock-icon-warning" />
            </div>
          </div>

          <div class="modal-body-content">
            <h3 class="modal-title">{{ selectedModule?.title }} is Not Subscribed</h3>
            <div class="modal-badge-wrap">
              <BaseBadge color="warning" size="sm">Enterprise Suite</BaseBadge>
            </div>
            <p class="modal-description">
              The <strong>{{ selectedModule?.title }}</strong> module is not subscribed in your deployment. Active operational modules include <strong>Inventory</strong>, <strong>Procurement</strong>, and <strong>Human Resources</strong>.
            </p>

            <div class="premium-features-list">
              <div class="feature-item">
                <Check :size="14" class="feature-check-icon" />
                <span>Full read and write permissions for organizational staff</span>
              </div>
              <div class="feature-item">
                <Check :size="14" class="feature-check-icon" />
                <span>Dedicated audit trail, reporting, and data exports</span>
              </div>
              <div class="feature-item">
                <Check :size="14" class="feature-check-icon" />
                <span>Automated workflows and ERP system integration</span>
              </div>
            </div>
          </div>
        </div>

        <div class="modal-footer-row">
          <AppButton variant="secondary-gray" size="sm" @click="closeUpgradeModal">Cancel</AppButton>
          <AppButton 
            variant="primary" 
            size="sm"
            @click="showToast(`Request sent to unlock ${selectedModule?.title}!`, 'success'); closeUpgradeModal()"
          >
            Request Access
          </AppButton>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.home-portal {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  font-family: inherit;
  overflow-x: hidden;
}

/* BLUE HERO HEADER */
.hero-section {
  background: linear-gradient(135deg, var(--alias-color-background-brand-blue, #0B529C) 0%, var(--alias-color-icon-info, #0084D1) 100%);
  color: var(--alias-color-text-on-brand, #ffffff);
  padding-bottom: 48px;
  position: relative;
  z-index: 20;
  box-shadow: 0 4px 20px rgba(11, 82, 156, 0.15);
}

/* HOME TOP BAR */
.home-topbar {
  height: 64px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 40px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.15);
}

.logo-box-portal {
  background: transparent;
  margin-left: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.logo-mark-portal {
  width: 32px;
  height: auto;
  aspect-ratio: 525 / 548;
  object-fit: contain;
  display: block;
}

.brand-info-portal {
  margin-left: 6px;
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.brand-title-portal {
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 700;
  color: #ffffff;
  margin: 0;
  line-height: 1.2;
}

.brand-subtitle-portal {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 400;
  color: rgba(255, 255, 255, 0.8);
  margin: 0;
}

.topbar-left {
  display: flex;
  align-items: center;
}

.topbar-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.btn-icon-portal {
  background: none;
  border: none;
  color: rgba(255, 255, 255, 0.85);
  cursor: pointer;
  padding: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  transition: all 0.2s;
}

.btn-icon-portal:hover {
  color: #ffffff;
  background-color: rgba(255, 255, 255, 0.15);
}

.topbar-separator-portal {
  width: 1px;
  height: 20px;
  background-color: rgba(255, 255, 255, 0.25);
  margin: 0 12px;
}

.profile-wrapper-portal {
  display: flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
  padding: 4px 8px;
  border: none;
  background: transparent;
  font-family: inherit;
  border-radius: 8px;
  transition: background 0.2s;
}

.profile-wrapper-portal:hover,
.profile-wrapper-portal.is-open {
  background-color: rgba(255, 255, 255, 0.15);
}

.profile-chevron-portal {
  transition: transform 0.15s ease;
}

.profile-chevron-portal.is-rotated {
  transform: rotate(180deg);
}

.btn-icon-portal.is-active {
  background-color: rgba(255, 255, 255, 0.2);
}

.btn-lang-portal {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 34px;
  padding: 0 10px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: rgba(255, 255, 255, 0.9);
  font-family: var(--qmt-font-family-sans);
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-lang-portal:hover,
.btn-lang-portal.is-active {
  color: #ffffff;
  background-color: rgba(255, 255, 255, 0.15);
}

.portal-lang-icon {
  flex-shrink: 0;
  opacity: 0.9;
}

.portal-calendar-badge {
  position: absolute;
  top: 1px;
  right: -4px;
  min-width: 20px;
  height: 14px;
  padding: 0 3px;
  border-radius: 4px;
  background-color: rgba(255, 255, 255, 0.92);
  color: var(--alias-color-background-brand-blue, #0b529c);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  line-height: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.avatar-container-portal {
  position: relative;
  display: flex;
}

.avatar-sm-portal {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  object-fit: cover;
  border: 1.5px solid rgba(255, 255, 255, 0.8);
}

.status-indicator-portal {
  position: absolute;
  bottom: 0;
  right: 0;
  width: 8px;
  height: 8px;
  background-color: var(--alias-color-background-success-strong, #009966);
  border: 1.5px solid var(--alias-color-background-brand-blue, #0b529c);
  border-radius: 50%;
}

.profile-info-text-portal {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 1px;
}

.profile-name-text-portal {
  font-size: var(--qmt-font-size-xs, 12px);
  font-weight: 500;
  line-height: 15px;
  color: #ffffff;
  white-space: nowrap;
}

.profile-role-text-portal {
  font-size: 10.5px;
  font-weight: 400;
  line-height: 13px;
  color: rgba(255, 255, 255, 0.78);
  white-space: nowrap;
}

.profile-chevron-portal {
  color: var(--alias-color-text-on-brand, #ffffff);
  opacity: 0.8;
}

.lock-icon-muted {
  color: var(--alias-color-icon-tertiary, #737373);
}

.lock-icon-warning {
  color: var(--alias-color-icon-warning, #e17100);
}

.feature-check-icon {
  color: var(--alias-color-icon-success, #009966);
  flex-shrink: 0;
}

.notification-badge-portal {
  position: absolute;
  top: 4px;
  right: 4px;
  background: var(--alias-color-icon-error, #e7000b);
  color: #ffffff;
  font-size: var(--qmt-font-size-xs, 11px);
  min-width: 15px;
  height: 15px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  font-weight: 700;
  border: 1.5px solid var(--alias-color-background-brand-blue, #0b529c);
}

/* HERO WELCOME CONTAINER */
.welcome-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  margin-top: 36px;
}

.welcome-title {
  font-size: var(--qmt-font-size-3xl, 26px);
  font-weight: 700;
  letter-spacing: 0;
  margin-bottom: 8px;
}

.welcome-subtitle {
  font-size: var(--qmt-font-size-md, 14px);
  color: rgba(255, 255, 255, 0.9);
  font-weight: 400;
  margin-bottom: 24px;
}

.search-box-wrapper {
  position: relative;
  width: 100%;
  max-width: 480px;
}

.search-icon-hero {
  position: absolute;
  left: 16px;
  top: 50%;
  transform: translateY(-50%);
  color: rgba(255, 255, 255, 0.7);
  pointer-events: none;
  z-index: 10;
}

.search-input-hero {
  width: 100%;
  height: 46px;
  padding: 12px 42px 12px 48px;
  border-radius: 24px;
  border: 1.5px solid rgba(255, 255, 255, 0.25);
  background-color: rgba(255, 255, 255, 0.15);
  color: #ffffff;
  font-size: var(--qmt-font-size-sm, 13px);
  outline: none;
  backdrop-filter: blur(8px);
  transition: all 0.25s ease;
}

.search-input-hero::placeholder {
  color: rgba(255, 255, 255, 0.7);
}

.search-input-hero:focus {
  border-color: rgba(255, 255, 255, 0.9);
  background-color: rgba(255, 255, 255, 0.25);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.hero-search-clear-btn {
  position: absolute;
  right: 12px;
  top: 50%;
  transform: translateY(-50%);
  width: 26px;
  height: 26px;
  border-radius: 9999px;
  border: none;
  background: rgba(255, 255, 255, 0.18);
  color: #ffffff;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  z-index: 10;
  transition: background-color 0.15s ease;
}

.hero-search-clear-btn:hover {
  background: rgba(255, 255, 255, 0.3);
}

/* PORTAL BODY */
.portal-body {
  flex: 1;
  padding: 24px 0 60px;
}

.portal-container {
  width: 100%;
  max-width: 1100px;
  margin: 0 auto;
  padding: 0 24px;
}

/* TOOLBAR & FILTERS */
.toolbar-section {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 28px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  padding-bottom: 16px;
  gap: 16px;
  flex-wrap: wrap;
}

.subscribed-summary {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
  font-weight: 500;
}

/* MODULES GRID */
.modules-grid-wrapper {
  display: flex;
  flex-direction: column;
  gap: 36px;
}

.section-group {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.section-header {
  display: flex;
  align-items: center;
}

.section-title {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  line-height: 20px;
  color: var(--alias-color-text-secondary, #404040);
  display: flex;
  align-items: center;
  gap: 8px;
}

.section-count-text {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  line-height: 16px;
  color: var(--alias-color-text-tertiary, #737373);
}

.cards-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 20px;
}

@media (max-width: 900px) {
  .cards-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 600px) {
  .cards-grid {
    grid-template-columns: 1fr;
  }
}

/* MODULE CARD */
.module-card {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  padding: 20px;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  position: relative;
  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.02);
  min-height: 146px;
}

.module-card:hover {
  transform: translateY(-2px);
  border-color: var(--alias-color-border-primary, #d4d4d4);
  box-shadow: 0 8px 16px -4px rgba(0, 0, 0, 0.06);
}

.subscribed-card:hover {
  border-color: var(--alias-color-background-brand-blue, #0b529c);
}

.unsubscribed-card {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.unsubscribed-card:hover {
  border-color: var(--alias-color-border-primary, #a3a3a3);
}

.card-header-row {
  margin-bottom: 14px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.card-icon-box {
  width: 42px;
  height: 42px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
}

.card-lock-indicator {
  padding: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.card-details {
  flex: 1;
}

.card-title {
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 700;
  color: var(--alias-color-text-secondary, #404040);
  margin-bottom: 6px;
}

.unsubscribed-card .card-title {
  color: var(--alias-color-text-secondary, #404040);
}

.card-desc {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  line-height: 1.5;
  margin-bottom: 0;
}

/* PORTAL FOOTER */
.portal-footer {
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  padding: 24px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  display: flex;
  justify-content: center;
  align-items: center;
  margin-top: auto;
}

.footer-links {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  flex-wrap: wrap;
  justify-content: center;
}

.footer-links a {
  color: var(--alias-color-text-tertiary, #737373);
  text-decoration: none;
  transition: color 0.2s;
}

.footer-links a:hover {
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.separator {
  color: var(--alias-color-border-primary, #d4d4d4);
}

/* MODAL OVERLAY (Common Top Anchor) */
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background-color: rgba(0, 0, 0, 0.5);
  backdrop-filter: blur(4px);
  z-index: 1100;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: var(--qmt-modal-top-offset, clamp(48px, 7vh, 72px)) 24px var(--qmt-modal-bottom-offset, 40px);
  animation: modalFadeIn 0.2s ease-out;
}

@keyframes modalFadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

.modal-card {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border-radius: var(--alias-radius-2xl, 16px);
  width: 100%;
  max-width: 460px;
  max-height: var(--qmt-modal-max-height, calc(100vh - 112px));
  overflow: hidden;
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.15), 0 10px 10px -5px rgba(0, 0, 0, 0.04);
  position: relative;
  display: flex;
  flex-direction: column;
  animation: modalSlideUp 0.25s cubic-bezier(0.16, 1, 0.3, 1);
}

.modal-card-body {
  position: relative;
  padding: 24px;
  overflow-y: auto;
  flex: 1 1 auto;
  min-height: 0;
}

@keyframes modalSlideUp {
  from { opacity: 0; transform: translateY(-8px) scale(0.985); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}

.modal-close-wrap {
  position: absolute;
  top: 14px;
  right: 14px;
}

.modal-badge-wrap {
  margin-bottom: 16px;
}

.modal-icon-header {
  display: flex;
  justify-content: center;
  margin-bottom: 16px;
}

.locked-badge-icon {
  width: 52px;
  height: 52px;
  background-color: var(--alias-color-background-warning-subtle, #fef3c6);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 0 0 4px var(--alias-color-background-warning-surface, #fffbeb);
}

.modal-body-content {
  text-align: center;
  margin-bottom: 24px;
}

.modal-title {
  font-size: var(--qmt-font-size-lg, 16px);
  font-weight: 700;
  color: var(--alias-color-text-secondary, #404040);
  margin-bottom: 4px;
}

.modal-subtitle {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 700;
  color: var(--alias-color-text-warning, #bb4d00);
  text-transform: uppercase;
  letter-spacing: 0;
  background-color: var(--alias-color-background-warning-subtle, #fef3c6);
  padding: 2px 8px;
  border-radius: 12px;
  display: inline-block;
  margin-bottom: 16px;
}

.modal-description {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
  line-height: 1.6;
  margin-bottom: 20px;
}

.premium-features-list {
  text-align: left;
  background-color: var(--alias-color-background-primary, #fafafa);
  padding: 16px;
  border-radius: 10px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.feature-item {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-secondary, #404040);
  font-weight: 500;
}

.modal-footer-row {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  padding: var(--qmt-modal-footer-padding, 12px 24px);
  background-color: var(--alias-color-background-primary, #fafafa);
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  flex-shrink: 0;
}

@keyframes homeModalDrawerUp {
  from { opacity: 0; transform: translateY(28px); }
  to { opacity: 1; transform: translateY(0); }
}

@media (min-width: 769px) {
  .home-mobile-only {
    display: none !important;
  }
}

@media (max-width: 768px) {
  .home-desktop-only {
    display: none !important;
  }

  .hero-section {
    padding-bottom: 0;
  }

  .welcome-container {
    display: none !important;
  }

  .home-topbar {
    height: 56px;
    padding: 0 14px;
    border-bottom: none;
    position: relative;
  }

  .home-topbar.is-mobile-searching .topbar-left,
  .home-topbar.is-mobile-searching .topbar-right {
    display: none;
  }

  .home-mobile-search-bar {
    position: relative;
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    height: 38px;
    padding: 0 10px 0 12px;
    border-radius: 9999px;
    border: 1px solid rgba(255, 255, 255, 0.35);
    background-color: rgba(255, 255, 255, 0.18);
  }

  .home-mobile-search-icon {
    color: rgba(255, 255, 255, 0.85);
    flex-shrink: 0;
  }

  .home-mobile-search-input {
    flex: 1;
    min-width: 0;
    border: none;
    outline: none;
    background: transparent;
    color: #ffffff;
    font-size: 13px;
    font-family: inherit;
  }

  .home-mobile-search-input::placeholder {
    color: rgba(255, 255, 255, 0.72);
  }

  .home-mobile-search-close {
    border: none;
    background: transparent;
    color: #ffffff;
    font-size: 12px;
    font-weight: 600;
    padding: 4px 6px;
    cursor: pointer;
    flex-shrink: 0;
  }

  .home-mobile-search-bar :deep(.qmt-search-popover) {
    position: fixed;
    top: 60px;
    left: 10px;
    right: 10px;
    max-height: calc(100dvh - 80px);
  }

  .logo-box-portal {
    margin-left: 0;
  }

  .logo-mark-portal {
    width: 28px;
  }

  .brand-title-portal {
    font-size: 13.5px;
  }

  .brand-subtitle-portal {
    font-size: 10.5px;
  }

  .home-topbar .topbar-right {
    gap: 4px;
  }

  .home-topbar .btn-icon-portal {
    padding: 6px;
    margin: 0 !important;
  }

  .profile-wrapper-portal {
    padding: 2px;
    gap: 0;
  }

  .portal-body {
    padding: 18px 0 36px;
  }

  .portal-container {
    padding: 0 14px;
  }

  .toolbar-section {
    margin-bottom: 18px;
    padding-bottom: 12px;
    gap: 10px;
    flex-direction: column;
    align-items: stretch;
  }

  .subscribed-summary {
    font-size: 12px;
  }

  .modules-grid-wrapper {
    gap: 24px;
  }

  .cards-grid {
    gap: 12px;
  }

  .module-card {
    padding: 16px;
    min-height: auto;
  }

  .portal-footer {
    padding: 16px 14px calc(16px + env(safe-area-inset-bottom, 0px));
  }

  .footer-links {
    gap: 8px 10px;
    font-size: 11px;
  }

  .modal-overlay {
    align-items: flex-end;
    padding: 44px 0 0 0;
  }

  .modal-card {
    max-width: 100%;
    width: 100%;
    height: calc(100dvh - 44px);
    max-height: calc(100dvh - 44px);
    border-radius: 16px 16px 0 0;
    animation: homeModalDrawerUp 0.24s cubic-bezier(0.16, 1, 0.3, 1);
  }

  .modal-card-body {
    padding: 20px 16px;
  }

  .modal-footer-row {
    padding: 12px 16px calc(12px + env(safe-area-inset-bottom, 0px));
  }
}
</style>
