<!--
  Authoritative QMT Topbar Profile Menu
  =====================================
  Informed by Figma `Haleta-Systems` node `9770:114637` (Menu), rebuilt strictly with
  current QMT components & design tokens:
  - Teleported viewport-aware popover (`--qmt-dropdown-*` & `--alias-color-*` tokens)
  - `<BaseNavItem type="horizontal">` (Figma `3345:24551` `Nav item base`) for menu items
  - `lucide-vue-next` icons (zero inline SVGs or rotated SVG divider images)
  - QMT brand/info gradient for `Upgrade Profile`
  - Soft error-surface `Logout` action confirmed via `useConfirmModal()` (`DeleteConfirmModal`)
-->
<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  Compass,
  Crown,
  HelpCircle,
  LogOut,
  Settings,
  UserCircle
} from 'lucide-vue-next';
import BaseNavItem from './BaseNavItem.vue';
import { useConfirmModal } from '../composables/useConfirmDelete';
import { useGuidedTour } from '../composables/useGuidedTour';
import { useToast } from '../composables/useToast';

const props = withDefaults(
  defineProps<{
    name?: string;
    email?: string;
    align?: 'left' | 'right';
  }>(),
  {
    name: 'Marta Tadesse',
    email: 'martatadesse@haleta.com',
    align: 'right'
  }
);

const route = useRoute();
const router = useRouter();
const { toast } = useToast();
const { confirmAction } = useConfirmModal();
const { startTourForRoute, startTour } = useGuidedTour();

const isOpen = ref(false);
const triggerWrapRef = ref<HTMLElement | null>(null);
const menuRef = ref<HTMLElement | null>(null);
const menuStyle = ref<Record<string, string>>({});

const updatePosition = () => {
  const trigger = triggerWrapRef.value;
  if (!trigger) return;
  const rect = trigger.getBoundingClientRect();
  const menuWidth = 248;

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
  await router.push('/procurement/plans');
  window.setTimeout(() => {
    startTour('procurement-plan-first-plan');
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
            <span class="profile-menu-email">{{ email }}</span>
          </div>

          <div class="profile-menu-divider" role="separator" />

          <!-- Upgrade Callout (Figma 9770:114788, QMT brand/info tokens) -->
          <button
            type="button"
            class="profile-upgrade-btn"
            role="menuitem"
            @click="handleUpgradeProfile"
          >
            <Crown :size="18" class="profile-upgrade-icon" fill="currentColor" />
            <span>Upgrade Profile</span>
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
  font-size: 16px;
  font-weight: 600;
  line-height: 24px;
  color: var(--alias-color-text-secondary, #404040);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  background: transparent;
}

.profile-menu-email {
  font-size: 12px;
  font-weight: 400;
  line-height: 18px;
  color: var(--alias-color-text-tertiary, #737373);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  background: transparent;
}

.profile-menu-divider {
  width: 100%;
  height: 1px;
  background-color: var(--qmt-dropdown-separator-color, var(--alias-color-border-subtle, #e5e5e5));
  flex-shrink: 0;
}

.profile-upgrade-btn {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 10px;
  border: none;
  border-radius: var(--alias-radius-lg, 8px);
  background-image: linear-gradient(
    95deg,
    var(--alias-color-info-500, #00a6f4) 0%,
    var(--alias-color-brand-blue-primary, #0b529c) 100%
  );
  color: #ffffff;
  font-family: inherit;
  font-size: var(--qmt-font-size-sm, 14px);
  font-weight: 500;
  line-height: 18px;
  cursor: pointer;
  transition: filter 0.15s ease, transform 0.12s ease;
  box-sizing: border-box;
}

.profile-upgrade-btn:hover {
  filter: brightness(0.95);
}

.profile-upgrade-btn:active {
  transform: scale(0.99);
}

.profile-upgrade-icon {
  color: var(--primitive-color-amber-300, #ffd230);
  flex-shrink: 0;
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
  padding: 8px 10px;
  border-radius: var(--qmt-dropdown-item-radius, 8px);
  font-size: var(--qmt-font-size-sm, 14px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.profile-menu-nav :deep(.profile-nav-item .qmt-nav-item__icon) {
  color: var(--alias-color-icon-secondary, #404040);
}

.profile-menu-nav :deep(.profile-nav-item:hover) {
  background-color: var(--qmt-dropdown-item-bg-hover, var(--alias-color-background-hover, #f5f5f5));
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
  font-size: var(--qmt-font-size-sm, 14px);
  font-weight: 500;
  line-height: 20px;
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
