<!--
  Authoritative QMT Topbar Profile Menu
  =====================================
  Informed by Figma `Haleta-Systems` node `9770:114637` (Menu), rebuilt strictly with
  current QMT components & design tokens:
  - Teleported viewport-aware popover (`--qmt-dropdown-*` & `--alias-color-*` tokens)
  - `<BaseNavItem type="horizontal">` (Figma `3345:24551` `Nav item base`) for menu items
  - `lucide-vue-next` icons (zero inline SVGs or rotated SVG divider images)
  - QMT brand/warm-gold callout for `Upgrade to Pro`
  - Soft error-surface `Logout` action confirmed via `useConfirmModal()` (`DeleteConfirmModal`)
-->
<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  ChevronRight,
  Compass,
  HelpCircle,
  LogOut,
  Monitor,
  Moon,
  Settings,
  Sun,
  UserCircle
} from 'lucide-vue-next';
import BaseNavItem from './BaseNavItem.vue';
import upgradeCrownUrl from '../assets/upgrade-crown.svg';
import { useConfirmModal } from '../composables/useConfirmDelete';
import { useGuidedTour } from '../composables/useGuidedTour';
import { useTheme, type ThemePreference } from '../composables/useTheme';
import { useToast } from '../composables/useToast';

const props = withDefaults(
  defineProps<{
    name?: string;
    role?: string;
    email?: string;
    align?: 'left' | 'right';
  }>(),
  {
    name: 'Marta Tadesse Bekele',
    role: 'Super Admin',
    email: 'martatadesse@haleta.com',
    align: 'right'
  }
);

const route = useRoute();
const router = useRouter();
const { toast } = useToast();
const { confirmAction } = useConfirmModal();
const { startTourForRoute, startTour } = useGuidedTour();
const { themePreference, systemTheme, isDark, setThemePreference } = useTheme();

const isOpen = ref(false);
const isThemePickerOpen = ref(false);
const triggerWrapRef = ref<HTMLElement | null>(null);
const menuRef = ref<HTMLElement | null>(null);
const menuStyle = ref<Record<string, string>>({});

const activeThemeIcon = computed(() => {
  if (themePreference.value === 'system') return Monitor;
  return isDark.value ? Moon : Sun;
});

const activeThemeLabel = computed(() => {
  if (themePreference.value === 'system') return 'Automatic';
  return themePreference.value === 'dark' ? 'Dark' : 'Light';
});

const themeModeOptions = computed(() => [
  {
    id: 'light' as ThemePreference,
    label: 'Light',
    hint: 'Always light theme',
    icon: Sun
  },
  {
    id: 'dark' as ThemePreference,
    label: 'Dark',
    hint: 'Always dark theme',
    icon: Moon
  },
  {
    id: 'system' as ThemePreference,
    label: `Automatic (${systemTheme.value === 'dark' ? 'Dark' : 'Light'})`,
    hint: `Follows system (${systemTheme.value === 'dark' ? 'Dark' : 'Light'})`,
    icon: Monitor
  }
]);

const activeThemeIndex = computed(() =>
  themeModeOptions.value.findIndex((opt) => opt.id === themePreference.value)
);

const handleToggleThemePicker = () => {
  isThemePickerOpen.value = !isThemePickerOpen.value;
};

const handleSelectThemePreference = (pref: ThemePreference) => {
  setThemePreference(pref);
};

const updatePosition = () => {
  const trigger = triggerWrapRef.value;
  if (!trigger) return;
  const rect = trigger.getBoundingClientRect();
  const menuWidth = 256;

  let left = props.align === 'right' ? rect.right - menuWidth : rect.left;
  if (left + menuWidth > window.innerWidth - 12) {
    left = Math.max(12, window.innerWidth - menuWidth - 12);
  }
  if (left < 12) left = 12;

  menuStyle.value = {
    position: 'fixed',
    top: `${rect.bottom + 8}px`,
    left: `${left}px`,
    width: `${menuWidth}px`,
    zIndex: '99999'
  };
};

const close = () => {
  isOpen.value = false;
  isThemePickerOpen.value = false;
};

const open = () => {
  isOpen.value = true;
  updatePosition();
  nextTick(updatePosition);
};

const toggle = () => {
  if (isOpen.value) close();
  else open();
};

const handleUpgradeProfile = () => {
  close();
  toast.info('Subscription upgrades are managed by your organization administrator.');
};

const handleUserProfile = () => {
  close();
  router.push('/hr/employees');
};

const handleSettings = () => {
  close();
  toast.info('System settings will open once the Settings module is enabled.');
};

const handleHelp = () => {
  close();
  toast.info('Haleta ERP Help Center documentation is coming soon.');
};

const handleGuidedTour = async () => {
  close();
  if (startTourForRoute(route.path)) return;
  await router.push('/inventory/stock-summary');
  window.setTimeout(() => {
    startTour('haleta-modules-rail-update-v1', 0);
  }, 300);
};

const handleLogout = async () => {
  close();
  const ok = await confirmAction({
    tone: 'error',
    title: 'Confirm logout?',
    entityType: 'Active Session',
    entityName: `${props.name} (${props.email})`,
    message: 'You will be signed out of Haleta ERP on this browser. Please make sure your changes are saved.',
    confirmLabel: 'Logout'
  });
  if (!ok) return;
  toast.success(`Signed out from ${props.name}.`);
  router.push('/');
};

const handleOutsideClick = (event: MouseEvent) => {
  if (!isOpen.value) return;
  const target = event.target as Node | null;
  if (!target) return;
  if (triggerWrapRef.value?.contains(target)) return;
  if (menuRef.value?.contains(target)) return;
  close();
};

const handleKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Escape' && isOpen.value) {
    event.stopPropagation();
    close();
  }
};

const handleViewportChange = () => {
  if (isOpen.value) updatePosition();
};

onMounted(() => {
  document.addEventListener('mousedown', handleOutsideClick);
  window.addEventListener('keydown', handleKeydown);
  window.addEventListener('resize', handleViewportChange);
  window.addEventListener('scroll', handleViewportChange, true);
});

onUnmounted(() => {
  document.removeEventListener('mousedown', handleOutsideClick);
  window.removeEventListener('keydown', handleKeydown);
  window.removeEventListener('resize', handleViewportChange);
  window.removeEventListener('scroll', handleViewportChange, true);
});
</script>

<template>
  <div ref="triggerWrapRef" class="profile-menu-trigger-wrap">
    <slot name="trigger" :toggle="toggle" :is-open="isOpen" />

    <Teleport to="body">
      <Transition name="qmt-profile-fade">
        <div
          v-if="isOpen"
          ref="menuRef"
          class="profile-menu-panel"
          :style="menuStyle"
          role="menu"
          aria-label="User profile menu"
        >
          <!-- Identity Header (Figma 9770:114639) -->
          <div class="profile-menu-identity">
            <span class="profile-menu-name">{{ name }}</span>
            <span v-if="role" class="profile-menu-role">{{ role }}</span>
            <span class="profile-menu-email">{{ email }}</span>
          </div>

          <div class="profile-menu-divider" role="separator" />

          <!-- Upgrade Callout (Complete left/right pill; crown padded inside left and peeking slightly up) -->
          <button
            type="button"
            class="profile-upgrade-btn"
            role="menuitem"
            @click="handleUpgradeProfile"
          >
            <span class="profile-upgrade-pill">
              <span class="profile-upgrade-crown-wrap" aria-hidden="true">
                <img :src="upgradeCrownUrl" alt="" class="profile-upgrade-crown-img" />
              </span>
              <span class="profile-upgrade-text">Upgrade to Enterprise</span>
              <ChevronRight :size="14" class="profile-upgrade-arrow" />
            </span>
          </button>

          <div class="profile-menu-divider" role="separator" />

          <!-- Primary Menu Items using authoritative BaseNavItem (Figma 3345:24551) -->
          <div class="profile-menu-nav">
            <BaseNavItem
              type="horizontal"
              label="User Profile"
              :icon="UserCircle"
              custom-class="profile-nav-item"
              @click="handleUserProfile"
            />
            <BaseNavItem
              type="horizontal"
              label="Settings"
              :icon="Settings"
              custom-class="profile-nav-item"
              @click="handleSettings"
            />

            <!-- Appearance / Dark Mode Collapsible Group (Exact QMT Sidebar Tree-Branch Pattern) -->
            <div class="nav-group" :class="{ 'is-expanded': isThemePickerOpen }">
              <BaseNavItem
                type="horizontal"
                tag="button"
                label="Dark Mode"
                :icon="activeThemeIcon"
                :show-chevron="true"
                :expanded="isThemePickerOpen"
                :badge="activeThemeLabel"
                :show-badge="!isThemePickerOpen"
                badge-variant="gray"
                custom-class="profile-nav-item profile-theme-parent"
                @click="handleToggleThemePicker"
              />

              <ul
                v-show="isThemePickerOpen"
                class="nav-group-children"
                role="group"
                aria-label="Dark mode options"
              >
                <li
                  v-for="(opt, oIdx) in themeModeOptions"
                  :key="opt.id"
                  class="nav-branch-row"
                  :class="{
                    'is-first': oIdx === 0,
                    'is-last': oIdx === themeModeOptions.length - 1,
                    'is-active': activeThemeIndex === oIdx,
                    'is-before-active': activeThemeIndex > oIdx
                  }"
                >
                  <svg
                    v-if="activeThemeIndex === oIdx"
                    class="nav-branch-dot"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <circle cx="12" cy="12" r="10.5" fill="currentColor" />
                  </svg>
                  <BaseNavItem
                    type="sub-item"
                    tag="button"
                    :icon="opt.icon"
                    :label="opt.label"
                    :title="opt.hint"
                    :active="themePreference === opt.id"
                    custom-class="nav-branch-item profile-sub-nav-item"
                    @click="handleSelectThemePreference(opt.id)"
                  />
                </li>
              </ul>
            </div>

            <BaseNavItem
              type="horizontal"
              label="Guided Tour"
              :icon="Compass"
              custom-class="profile-nav-item"
              @click="handleGuidedTour"
            />
            <BaseNavItem
              type="horizontal"
              label="Help"
              :icon="HelpCircle"
              custom-class="profile-nav-item"
              @click="handleHelp"
            />
          </div>

          <div class="profile-menu-divider" role="separator" />

          <!-- Destructive Soft Error Logout Row (Figma 9770:114649) -->
          <button
            type="button"
            class="profile-logout-btn"
            role="menuitem"
            @click="handleLogout"
          >
            <LogOut :size="18" class="profile-logout-icon" />
            <span>Logout</span>
          </button>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<style scoped>
.profile-menu-trigger-wrap {
  position: relative;
  display: inline-flex;
  align-items: center;
}

.profile-menu-panel {
  background-color: var(--qmt-dropdown-panel-bg, var(--alias-color-background-surface-elevated, #ffffff));
  border: 1px solid var(--qmt-dropdown-panel-border, var(--alias-color-border-subtle, #e5e5e5));
  border-radius: var(--alias-radius-2xl, 16px);
  padding: var(--alias-spacing-lg, 12px);
  box-shadow:
    0 12px 24px -4px var(--qmt-color-shadow-medium, rgba(10, 13, 18, 0.14)),
    0 4px 8px -2px var(--qmt-color-shadow-faint, rgba(10, 13, 18, 0.06));
  display: flex;
  flex-direction: column;
  gap: var(--alias-spacing-md, 8px);
  box-sizing: border-box;
  font-family: var(--qmt-font-family-sans);
}

.profile-menu-identity {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 2px 4px;
  background: transparent;
}

.profile-menu-name {
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  line-height: var(--qmt-line-height-md, 20px);
  color: var(--alias-color-text-secondary, #404040);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  background: transparent;
}

.profile-menu-role,
.profile-menu-email {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 400;
  line-height: var(--qmt-line-height-xs, 16px);
  color: var(--alias-color-text-tertiary, #737373);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  background: transparent;
}

.profile-menu-role {
  font-weight: 500;
}

.profile-menu-divider {
  width: 100%;
  height: 1px;
  background-color: var(--qmt-dropdown-separator-color, var(--alias-color-border-subtle, #e5e5e5));
  flex-shrink: 0;
}

.profile-upgrade-btn {
  --_upgrade-bg: linear-gradient(90deg, #FFF3CC 0%, #FDE29B 100%);
  --_upgrade-bg-hover: linear-gradient(90deg, #FEEEC7 0%, #FCD374 100%);
  --_upgrade-border: #FDE29B;
  --_upgrade-border-hover: #F5B841;
  --_upgrade-fg: var(--primitive-color-brand-orange-700, #b44309);
  --_upgrade-arrow: var(--primitive-color-brand-orange-600, #d96306);

  width: 100%;
  display: block;
  padding: 0;
  border: none;
  background: transparent;
  font-family: inherit;
  cursor: pointer;
  transition: transform 0.14s ease, filter 0.14s ease;
  box-sizing: border-box;
  outline: none;
}

:global([data-theme="dark"]) .profile-upgrade-btn {
  --_upgrade-bg: linear-gradient(90deg, rgba(180, 83, 9, 0.28) 0%, rgba(217, 119, 6, 0.2) 100%);
  --_upgrade-bg-hover: linear-gradient(90deg, rgba(180, 83, 9, 0.38) 0%, rgba(217, 119, 6, 0.3) 100%);
  --_upgrade-border: rgba(251, 191, 36, 0.32);
  --_upgrade-border-hover: rgba(251, 191, 36, 0.55);
  --_upgrade-fg: var(--alias-color-text-warning, #fcd34d);
  --_upgrade-arrow: var(--alias-color-text-warning, #fcd34d);
}

.profile-upgrade-btn:hover .profile-upgrade-pill,
.profile-upgrade-btn:focus-visible .profile-upgrade-pill {
  background-image: var(--_upgrade-bg-hover);
  border-color: var(--_upgrade-border-hover);
}

.profile-upgrade-btn:hover .profile-upgrade-arrow {
  transform: translateX(2px);
}

.profile-upgrade-btn:active {
  transform: scale(0.99);
}

.profile-upgrade-pill {
  position: relative;
  width: 100%;
  height: 36px;
  padding: 0 10px 0 12px;
  display: flex;
  align-items: center;
  gap: 8px;
  border-radius: 8px;
  border: 1px solid var(--_upgrade-border);
  background-image: var(--_upgrade-bg);
  color: var(--_upgrade-fg);
  transition: background-image 0.15s ease, border-color 0.15s ease, color 0.15s ease;
  box-sizing: border-box;
}

.profile-upgrade-crown-wrap {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  flex-shrink: 0;
}

.profile-upgrade-crown-img {
  width: 24px;
  height: 20px;
  display: block;
  object-fit: contain;
}

.profile-upgrade-text {
  flex: 1;
  min-width: 0;
  text-align: left;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  line-height: 18px;
  color: var(--_upgrade-fg);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.profile-upgrade-arrow {
  color: var(--_upgrade-arrow);
  flex-shrink: 0;
  transition: transform 0.15s ease, color 0.15s ease;
}

.profile-menu-nav {
  display: flex;
  flex-direction: column;
  gap: 2px;
  width: 100%;
}

.profile-menu-nav :deep(.profile-nav-item) {
  width: 100%;
  justify-content: flex-start;
  text-align: left;
  padding: 8px 10px;
  background-color: transparent;
  border-radius: var(--qmt-dropdown-item-radius, 8px);
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  --qmt-nav-item-icon: var(--alias-color-icon-tertiary, #737373);
  --qmt-nav-item-icon-hover: var(--alias-color-icon-tertiary, #737373);
  --qmt-nav-item-neutral-icon-current: var(--alias-color-icon-tertiary, #737373);
}

.profile-menu-nav :deep(.profile-nav-item .qmt-nav-item__icon),
.profile-menu-nav :deep(.profile-nav-item:hover .qmt-nav-item__icon),
.profile-menu-nav :deep(.profile-nav-item .qmt-nav-item__chevron) {
  color: var(--alias-color-icon-tertiary, #737373);
}

.profile-menu-nav :deep(.profile-theme-parent .qmt-nav-item__chevron) {
  width: 14px;
  height: 14px;
}

.profile-menu-nav :deep(.profile-nav-item:hover) {
  background-color: var(--qmt-dropdown-item-bg-hover, var(--alias-color-background-hover, #f5f5f5));
  color: var(--alias-color-text-secondary, #404040);
}

/* Collapsible Menu Group Styling (Exact QMT Sidebar Tree-Branch Connector UI) */
.nav-group {
  display: flex;
  flex-direction: column;
  gap: 0;
  width: 100%;
}

.nav-group-children {
  /* Parent row: 1px border + 10px padding-x + 9px (half of 18px icon) = 20px trunk center */
  --branch-trunk-x: 19px;
  --branch-indent: 31px;
  --branch-span: calc(var(--branch-indent) - var(--branch-trunk-x));
  --branch-gap: 3px;
  --branch-radius: 9px;
  --branch-color: var(--alias-color-border-subtle, #e5e5e5);
  --branch-color-active: var(--alias-color-text-disabled, #a1a1a1);
  --branch-dot-color: var(--alias-color-icon-secondary, #404040);

  list-style: none;
  padding: var(--branch-gap) 0 2px var(--branch-indent);
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: var(--branch-gap);
  position: relative;
}

.nav-branch-row {
  position: relative;
  display: flex;
  align-items: center;
  --row-upper-color: var(--branch-color);
  --row-lower-color: var(--branch-color);
  --row-tick-color: var(--branch-color);
}

.nav-branch-row.is-before-active {
  --row-upper-color: var(--branch-color-active);
  --row-lower-color: var(--branch-color-active);
  --row-tick-color: var(--branch-color);
}

.nav-branch-row.is-active {
  --row-upper-color: var(--branch-color-active);
  --row-tick-color: var(--branch-color-active);
  --row-lower-color: var(--branch-color);
}

.nav-branch-row::before {
  content: '';
  position: absolute;
  left: calc(-1 * var(--branch-span));
  top: calc(-1 * var(--branch-gap));
  width: var(--branch-span);
  height: calc(50% + var(--branch-gap) + 0.5px);
  border-left: 1px solid var(--row-upper-color);
  border-bottom: 1px solid var(--row-tick-color);
  box-sizing: border-box;
  pointer-events: none;
}

.nav-branch-row.is-last::before {
  border-bottom-left-radius: var(--branch-radius);
}

.nav-branch-row:not(.is-last)::after {
  content: '';
  position: absolute;
  left: calc(-1 * var(--branch-span));
  top: 50%;
  bottom: -1px;
  width: var(--branch-span);
  border-left: 1px solid var(--row-lower-color);
  box-sizing: border-box;
  pointer-events: none;
}

.nav-branch-dot {
  position: absolute;
  left: calc(-1 * var(--branch-span) + 0.5px);
  top: 50%;
  width: 8px;
  height: 8px;
  margin-left: -4px;
  margin-top: -4px;
  display: block;
  color: var(--branch-dot-color);
  overflow: visible;
  pointer-events: none;
  z-index: 2;
}

.nav-branch-row.is-last .nav-branch-dot {
  left: calc(-1 * var(--branch-span) + 3.3px);
  top: calc(50% - 2.8px);
}

.nav-group-children :deep(.nav-branch-item.profile-sub-nav-item) {
  position: relative;
  z-index: 1;
  width: 100%;
  min-height: 32px;
  padding: 5px 10px;
  gap: 8px;
  text-align: left;
  background-color: transparent;
  color: var(--alias-color-text-secondary, #404040);
  --qmt-nav-item-icon: var(--alias-color-icon-tertiary, #737373);
  --qmt-nav-item-icon-hover: var(--alias-color-icon-tertiary, #737373);
  --qmt-nav-item-neutral-icon-current: var(--alias-color-icon-tertiary, #737373);
}

.nav-group-children :deep(.nav-branch-item.profile-sub-nav-item .qmt-nav-item__icon),
.nav-group-children :deep(.nav-branch-item.profile-sub-nav-item:hover .qmt-nav-item__icon),
.nav-group-children :deep(.nav-branch-item.profile-sub-nav-item.is-active .qmt-nav-item__icon) {
  width: 14px;
  height: 14px;
  color: var(--alias-color-icon-tertiary, #737373);
}

.nav-group-children :deep(.nav-branch-item.profile-sub-nav-item .qmt-nav-item__label) {
  font-size: var(--qmt-font-size-xs, 12px);
  line-height: 18px;
}

.nav-group-children :deep(.nav-branch-item.profile-sub-nav-item.is-active) {
  background-color: var(--alias-color-background-secondary, #f5f5f5);
  color: var(--alias-color-text-secondary, #404040);
}

.profile-logout-btn {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 10px;
  border: none;
  border-radius: var(--qmt-dropdown-item-radius, 8px);
  background-color: transparent;
  color: var(--alias-color-text-secondary, #404040);
  font-family: inherit;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  line-height: var(--qmt-line-height-sm, 18px);
  cursor: pointer;
  transition: background-color 0.14s ease, color 0.14s ease;
  box-sizing: border-box;
}

.profile-logout-icon {
  color: var(--qmt-dropdown-item-icon-lifecycle, var(--alias-color-icon-tertiary, #737373));
  flex-shrink: 0;
  transition: color 0.14s ease;
}

.profile-logout-btn:hover,
.profile-logout-btn:focus-visible {
  background-color: var(--alias-color-background-error-surface, #fef2f2);
  color: var(--alias-color-text-error, #c10007);
}

.profile-logout-btn:hover .profile-logout-icon,
.profile-logout-btn:focus-visible .profile-logout-icon {
  color: var(--alias-color-icon-error, #e7000b);
}

/* Popover animation */
.qmt-profile-fade-enter-active,
.qmt-profile-fade-leave-active {
  transition: opacity 0.14s ease, transform 0.16s cubic-bezier(0.16, 1, 0.3, 1);
}

.qmt-profile-fade-enter-from,
.qmt-profile-fade-leave-to {
  opacity: 0;
  transform: translateY(-6px) scale(0.98);
}
</style>
