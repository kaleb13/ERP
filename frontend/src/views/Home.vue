<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';
import { 
  Box, ShoppingCart, DollarSign, ShoppingBag, Users, Tag, 
  Settings, Sliders, Building2, Search, Maximize, Minimize, Moon, Sun, Contrast, CalendarDays, MessageCircleQuestion, Compass, Keyboard, HelpCircle,
  Bell, ChevronDown, Check, Lock, X, Receipt, Target
} from 'lucide-vue-next';
import usFlagUrl from '../assets/flag-us.svg';
import etFlagUrl from '../assets/flag-et.svg';
import BaseTabs from '../components/BaseTabs.vue';
import BaseBadge, { type BadgeColor } from '../components/BaseBadge.vue';
import BaseAvatar from '../components/BaseAvatar.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../components/BaseDropdownMenu.vue';
import AppButton from '../components/AppButton.vue';
import GlobalSearchPopover from '../components/GlobalSearchPopover.vue';
import TopbarNotificationMenu from '../components/TopbarNotificationMenu.vue';
import TopbarProfileMenu from '../components/TopbarProfileMenu.vue';
import { useTheme } from '../composables/useTheme';
import { useFullscreen, useLocale } from '../composables/useFullscreen';
import { useGuidedTour } from '../composables/useGuidedTour';
import { useToast } from '../composables/useToast';
import { useCalendarSystem } from '../utils/dateFormat';
import {
  searchGlobalCatalog,
  type GlobalSearchItem
} from '../utils/globalSearchCatalog';
import { evaluateCalculator, type CalculationResult } from '../utils/quickCalculator';

const router = useRouter();
const { isDark, toggleTheme, isHighContrast, toggleContrast } = useTheme();
const { isFullscreen, toggleFullscreen } = useFullscreen();
const { locale, setLocale } = useLocale();
const { calendarSystem, setCalendarSystem } = useCalendarSystem();
const { startTour } = useGuidedTour();
const { toast } = useToast();

const handleToggleFullscreen = async () => {
  const ok = await toggleFullscreen();
  if (!ok) {
    toast.warning('Fullscreen mode is blocked by your browser.');
  }
};

const handleToggleContrast = () => {
  toggleContrast();
  toast.info(isHighContrast.value ? 'High contrast mode enabled.' : 'Standard contrast restored.');
};

const hasUnreadHelpTip = ref(true);
const helpMenuItems = computed<DropdownMenuItem[]>(() => [
  { key: 'sec-help', sectionLabel: 'Help & Onboarding' },
  {
    key: 'tour',
    label: 'Guided Tour',
    icon: Compass,
    onClick: () => {
      hasUnreadHelpTip.value = false;
      startTour('home-portal-v1', 0);
    }
  },
  {
    key: 'shortcuts',
    label: 'Quick Search (⌘K)',
    icon: Keyboard,
    onClick: () => {
      hasUnreadHelpTip.value = false;
      heroSearchInputRef.value?.focus();
      isHeroSearchOpen.value = true;
      activeHeroSearchIdx.value = 0;
    }
  },
  {
    key: 'center',
    label: 'Help Center',
    icon: HelpCircle,
    onClick: () => {
      hasUnreadHelpTip.value = false;
      toast.info('Haleta ERP Help Center — select any module card below or press ⌘K / Ctrl+K to search.');
    }
  }
]);

const currentLanguageLabel = computed(() => (locale.value === 'am' ? 'Amharic' : 'English'));
const currentLanguageFlag = computed(() => (locale.value === 'am' ? etFlagUrl : usFlagUrl));
const languageMenuItems = computed<DropdownMenuItem[]>(() => [
  { key: 'sec-lang', sectionLabel: 'Display Language' },
  {
    key: 'en',
    label: 'English (US)',
    iconSrc: usFlagUrl,
    selected: locale.value === 'en',
    onClick: () => {
      setLocale('en');
      toast.info('Language set to English (US).');
    }
  },
  {
    key: 'am',
    label: 'Amharic',
    iconSrc: etFlagUrl,
    selected: locale.value === 'am',
    onClick: () => {
      setLocale('am');
      toast.info('Language set to Amharic (preview).');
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
      toast.info('Calendar switched to Gregorian (GC).');
    }
  },
  {
    key: 'ec',
    label: 'Ethiopian (EC)',
    selected: calendarSystem.value === 'EC',
    onClick: () => {
      setCalendarSystem('EC');
      toast.info('Calendar switched to Ethiopian (EC).');
    }
  }
]);

// Active tab filter
const activeFilter = ref<'all' | 'subscribed' | 'unsubscribed'>('all');

// Search query across modules and pages
const searchQuery = ref('');
const heroSearchWrapRef = ref<HTMLElement | null>(null);
const heroSearchInputRef = ref<HTMLInputElement | null>(null);
const isHeroSearchOpen = ref(false);
const activeHeroSearchIdx = ref(0);

const heroSearchResults = computed(() => searchGlobalCatalog(searchQuery.value, 14));
const heroCalcResult = computed(() => evaluateCalculator(searchQuery.value));
const heroTotalSelectable = computed(
  () => (heroCalcResult.value ? 1 : 0) + heroSearchResults.value.length
);

const copyHeroCalculation = async (calc: CalculationResult) => {
  try {
    await navigator.clipboard.writeText(calc.rawValue);
    toast.success(`Copied ${calc.formatted} to clipboard.`);
  } catch {
    toast.info(`Result: ${calc.formatted}`);
  }
  isHeroSearchOpen.value = false;
  heroSearchInputRef.value?.blur();
};

const selectHeroSearchItem = (item: GlobalSearchItem) => {
  isHeroSearchOpen.value = false;
  heroSearchInputRef.value?.blur();
  if (!item.subscribed) {
    openUpgradeModal({
      title: item.label,
      desc: `${item.label} (${item.module}) is not subscribed in your current Haleta ERP deployment.`
    });
    return;
  }
  searchQuery.value = '';
  router.push(item.to);
};

const handleHeroSearchKeydown = (e: KeyboardEvent) => {
  if (!isHeroSearchOpen.value) return;
  if (e.key === 'Escape') {
    isHeroSearchOpen.value = false;
    heroSearchInputRef.value?.blur();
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
  if (
    isHeroSearchOpen.value &&
    heroSearchWrapRef.value &&
    !heroSearchWrapRef.value.contains(e.target as Node)
  ) {
    isHeroSearchOpen.value = false;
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
        id: 'buying', 
        title: 'Buying', 
        desc: 'Manage supplier relationships, purchase requests, RFQs, and purchase orders.', 
        icon: Tag, 
        iconColor: 'var(--alias-color-icon-success, #009966)',
        iconBg: 'var(--alias-color-background-success-surface, #ECFDF5)',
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
        icon: Target, 
        iconColor: 'var(--alias-color-icon-brand, #0B529C)',
        iconBg: 'var(--alias-color-background-brand-blue-surface, #F1F7FE)',
        subscribed: true,
        route: '/pms/periods' 
      }
    ]
  },
  {
    title: 'Sales & Financial Management',
    id: 'sales_financial',
    modules: [
      { 
        id: 'sales', 
        title: 'Sales', 
        desc: 'Customer accounts, pricing agreements, quotations, sales pipelines, and customer segments.', 
        icon: ShoppingBag, 
        iconColor: 'var(--alias-color-icon-accent-orange, #F54900)',
        iconBg: 'var(--alias-color-background-accent-orange-surface, #FFF7ED)',
        subscribed: false 
      },
      { 
        id: 'finance', 
        title: 'Finance', 
        desc: 'Financial reporting, general ledger, cash flows, and expense allocations.', 
        icon: DollarSign, 
        iconColor: 'var(--alias-color-icon-error, #E7000B)',
        iconBg: 'var(--alias-color-background-error-surface, #FEF2F2)',
        subscribed: false 
      },
      { 
        id: 'selling', 
        title: 'Point of Sale', 
        desc: 'Point-of-sale checkout, customer receipts, credit notes, and counter operations.', 
        icon: Receipt, 
        iconColor: 'var(--alias-color-icon-warning, #E17100)',
        iconBg: 'var(--alias-color-background-warning-surface, #FFFBEB)',
        subscribed: false 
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

const getCategoryBadgeColor = (section: any): BadgeColor => {
  const total = section.modules.length;
  const subscribed = section.modules.filter((m: any) => m.subscribed).length;
  if (subscribed === total && total > 0) return 'success';
  if (subscribed > 0) return 'primary';
  return 'gray';
};

// Handle module card click
const handleModuleClick = (mod: any) => {
  if (mod.subscribed && mod.route) {
    router.push(mod.route);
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
      <header class="home-topbar">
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

        <div class="topbar-right" data-tour="home-topbar-tools">
          <BaseDropdownMenu :items="helpMenuItems" align="right" min-width="204px">
            <template #trigger="{ toggle, isOpen }">
              <button
                type="button"
                class="btn-icon-portal relative"
                :class="{ 'is-active': isOpen }"
                title="Help & Guided Tour"
                aria-label="Open Help and Guided Tour"
                :aria-expanded="isOpen"
                @click="hasUnreadHelpTip = false; toggle()"
              >
                <MessageCircleQuestion :size="18" />
                <span v-if="hasUnreadHelpTip" class="portal-help-dot" aria-hidden="true"></span>
              </button>
            </template>
          </BaseDropdownMenu>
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
            class="btn-icon-portal"
            :class="{ 'is-active': isHighContrast }"
            :title="isHighContrast ? 'Disable High Contrast' : 'Enable High Contrast'"
            :aria-label="isHighContrast ? 'Disable High Contrast' : 'Enable High Contrast'"
            :aria-pressed="isHighContrast"
            @click="handleToggleContrast"
          >
            <Contrast :size="18" />
          </button>
          <BaseDropdownMenu :items="languageMenuItems" align="right" min-width="184px">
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
                <img :src="currentLanguageFlag" alt="" class="portal-lang-flag" />
                <span>{{ currentLanguageLabel }}</span>
              </button>
            </template>
          </BaseDropdownMenu>
          <BaseDropdownMenu :items="calendarMenuItems" align="right" min-width="184px">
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
          
          <div class="topbar-separator-portal"></div>
          
          <TopbarProfileMenu
            name="Marta Tadesse"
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
                  name="Marta Tadesse"
                  size="xs"
                  status="online"
                />
                <div class="profile-info-text-portal">
                  <span class="profile-name-text-portal">Marta Tadesse</span>
                </div>
                <ChevronDown :size="14" class="profile-chevron-portal" :class="{ 'is-rotated': isOpen }" />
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
            v-if="isHeroSearchOpen && (searchQuery.trim().length > 0 || heroSearchResults.length > 0)"
            :query="searchQuery"
            :results="heroSearchResults"
            :calc-result="heroCalcResult"
            v-model:active-index="activeHeroSearchIdx"
            variant="hero"
            @select-item="selectHeroSearchItem"
            @copy-calculation="copyHeroCalculation"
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
                {{ section.title }}
                <BaseBadge :color="getCategoryBadgeColor(section)" size="sm">
                  {{ getCategoryCountText(section) }}
                </BaseBadge>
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
                    <Lock :size="14" class="lock-icon-muted" />
                  </div>
                </div>

                <!-- Card Content -->
                <div class="card-details">
                  <h4 class="card-title">{{ mod.title }}</h4>
                  <p class="card-desc">{{ mod.desc }}</p>
                </div>

                <!-- Card Status Footer -->
                <div class="card-status-footer">
                  <BaseBadge :color="mod.subscribed ? 'success' : 'gray'" size="sm">
                    <template #icon-left>
                      <Check v-if="mod.subscribed" :size="11" />
                      <Lock v-else :size="10" />
                    </template>
                    {{ mod.subscribed ? 'Subscribed' : 'Not Subscribed' }}
                  </BaseBadge>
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

        <div class="modal-footer-row">
          <AppButton variant="secondary-gray" size="md" @click="closeUpgradeModal">Cancel</AppButton>
          <AppButton 
            variant="primary" 
            size="md"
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
  background-color: var(--alias-color-background-primary, #fafafa);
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
  font-size: var(--qmt-font-size-md, 16px);
  font-weight: 700;
  color: #ffffff;
  margin: 0;
  line-height: 1.2;
}

.brand-subtitle-portal {
  font-size: var(--qmt-font-size-xs, 12px);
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

.portal-help-dot {
  position: absolute;
  top: 5px;
  right: 5px;
  width: 6px;
  height: 6px;
  border-radius: 9999px;
  background-color: #ffffff;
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
  font-size: var(--qmt-font-size-sm, 14px);
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-lang-portal:hover,
.btn-lang-portal.is-active {
  color: #ffffff;
  background-color: rgba(255, 255, 255, 0.15);
}

.portal-lang-flag {
  width: 20px;
  height: 14px;
  border-radius: 2px;
  object-fit: cover;
  flex-shrink: 0;
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.2);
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
  font-size: var(--qmt-font-size-xs, 12px);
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
  background-color: #009966;
  border: 1.5px solid var(--alias-color-background-brand-blue, #0b529c);
  border-radius: 50%;
}

.profile-info-text-portal {
  display: flex;
  flex-direction: column;
}

.profile-name-text-portal {
  font-size: var(--qmt-font-size-sm, 14px);
  font-weight: 500;
  color: #ffffff;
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
  font-size: var(--qmt-font-size-xs, 12px);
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
  font-size: 32px;
  font-weight: 700;
  letter-spacing: 0;
  margin-bottom: 8px;
}

.welcome-subtitle {
  font-size: var(--qmt-font-size-md, 16px);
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
  font-size: 14px;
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
  font-size: var(--qmt-font-size-sm, 14px);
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
  font-size: var(--qmt-font-size-md, 16px);
  font-weight: 700;
  color: var(--alias-color-text-secondary, #404040);
  display: flex;
  align-items: center;
  gap: 8px;
}

.category-badge {
  font-size: var(--qmt-font-size-xs, 12px);
  font-weight: 500;
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-tertiary, #737373);
  padding: 2px 8px;
  border-radius: 4px;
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
  min-height: 180px;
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
  font-size: var(--qmt-font-size-md, 16px);
  font-weight: 700;
  color: var(--alias-color-text-secondary, #404040);
  margin-bottom: 6px;
}

.unsubscribed-card .card-title {
  color: var(--alias-color-text-secondary, #404040);
}

.card-desc {
  font-size: 12px;
  color: var(--alias-color-text-tertiary, #737373);
  line-height: 1.5;
  margin-bottom: 12px;
}

.card-status-footer {
  margin-top: auto;
  display: flex;
  align-items: center;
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
  font-size: 12px;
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
  border-radius: 14px;
  width: 100%;
  max-width: 460px;
  max-height: var(--qmt-modal-max-height, calc(100vh - 112px));
  overflow-y: auto;
  padding: 28px;
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.15), 0 10px 10px -5px rgba(0, 0, 0, 0.04);
  position: relative;
  display: flex;
  flex-direction: column;
  animation: modalSlideUp 0.25s cubic-bezier(0.16, 1, 0.3, 1);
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
  font-size: 18px;
  font-weight: 700;
  color: var(--alias-color-text-secondary, #404040);
  margin-bottom: 4px;
}

.modal-subtitle {
  font-size: var(--qmt-font-size-xs, 12px);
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
  font-size: var(--qmt-font-size-sm, 14px);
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
  font-size: 12px;
  color: var(--alias-color-text-secondary, #404040);
  font-weight: 500;
}

.modal-footer-row {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}
</style>
