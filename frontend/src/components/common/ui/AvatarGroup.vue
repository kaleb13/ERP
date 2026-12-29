<!--
  Authoritative QMT AvatarGroup Component (Figma 3345:28608)
  ==============================================================
  WHEN TO USE (SCENARIOS & PLACES):
  - Multi-stakeholder rosters: Evaluation committees, tender opening boards, joint sign-off lists,
    multi-tier approval chains, shift rosters, and department member overviews.
  - Displays up to `max` (default 4) overlapping avatars with a clean +N overflow indicator pill.
  - Can be rendered inside table cells (`Table cell / Avatar group`), summary cards, or inspection headers.

  WHEN NOT TO USE:
  - DO NOT use for single employee profiles or individual users (use `BaseAvatar.vue` instead).
  - DO NOT use in standard form inputs or filter triggers.
-->
<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue';
import BaseAvatar from './BaseAvatar.vue';

export interface AvatarItem {
  id?: string | number;
  src?: string;
  name?: string;
  text?: string;
  role?: string;
  subtitle?: string;
  /** Extra line in the roster menu. */
  note?: string;
  status?: 'online' | 'company' | 'busy' | 'offline' | boolean;
}

interface Props {
  /** Array of avatar items */
  items: AvatarItem[];
  /** Maximum number of avatars visible before +N pill */
  max?: number;
  /** Avatar dimension */
  size?: 'xs' | 'sm' | 'md' | 'lg';
  /** Open a compact anchored roster menu when clicked */
  showRosterMenu?: boolean;
  /** Title displayed in the roster menu header */
  rosterTitle?: string;
}

const props = withDefaults(defineProps<Props>(), {
  max: 4,
  size: 'md',
  showRosterMenu: false,
  rosterTitle: 'Members'
});

const visibleItems = computed(() => {
  return props.items.slice(0, props.max);
});

const remainingCount = computed(() => {
  return Math.max(0, props.items.length - props.max);
});

const triggerRef = ref<HTMLElement | null>(null);
const menuRef = ref<HTMLElement | null>(null);
const isMenuOpen = ref(false);
const menuCoords = ref<{ top: number; left: number }>({ top: 0, left: 0 });

const updateMenuPosition = () => {
  const trigger = triggerRef.value;
  if (!trigger) return;
  const rect = trigger.getBoundingClientRect();
  const menuRect = menuRef.value?.getBoundingClientRect();
  const menuW = menuRect?.width || 272;
  const menuH = menuRect?.height || Math.min(300, 52 + props.items.length * 48);
  const margin = 12;

  let top = rect.bottom + 6;
  if (top + menuH > window.innerHeight - margin && rect.top - menuH - 6 >= margin) {
    top = rect.top - menuH - 6;
  } else if (top + menuH > window.innerHeight - margin) {
    top = Math.max(margin, window.innerHeight - menuH - margin);
  }

  let left = rect.left;
  if (left + menuW > window.innerWidth - margin) {
    left = Math.max(margin, rect.right - menuW);
  }
  if (left < margin) left = margin;

  menuCoords.value = {
    top: Math.round(top),
    left: Math.round(left)
  };
};

const closeRosterMenu = () => {
  isMenuOpen.value = false;
};

const toggleRosterMenu = () => {
  if (!props.showRosterMenu || props.items.length === 0) return;
  if (isMenuOpen.value) {
    closeRosterMenu();
    return;
  }
  isMenuOpen.value = true;
  nextTick(updateMenuPosition);
};

const handleDocumentClick = (e: MouseEvent) => {
  if (!isMenuOpen.value) return;
  const target = e.target as Node;
  if (triggerRef.value?.contains(target) || menuRef.value?.contains(target)) return;
  closeRosterMenu();
};

const handleKeyDown = (e: KeyboardEvent) => {
  if (e.key === 'Escape' && isMenuOpen.value) {
    closeRosterMenu();
  }
};

const handleViewportChange = () => {
  if (isMenuOpen.value) updateMenuPosition();
};

onMounted(() => {
  document.addEventListener('mousedown', handleDocumentClick, true);
  document.addEventListener('keydown', handleKeyDown);
  window.addEventListener('resize', handleViewportChange);
  window.addEventListener('scroll', handleViewportChange, true);
});

onUnmounted(() => {
  document.removeEventListener('mousedown', handleDocumentClick, true);
  document.removeEventListener('keydown', handleKeyDown);
  window.removeEventListener('resize', handleViewportChange);
  window.removeEventListener('scroll', handleViewportChange, true);
});
</script>

<template>
  <div
    ref="triggerRef"
    class="qmt-avatar-group"
    :class="[`qmt-avatar-group--${size}`, { 'qmt-avatar-group--interactive': showRosterMenu }]"
    :role="showRosterMenu ? 'button' : undefined"
    :tabindex="showRosterMenu ? 0 : undefined"
    :aria-expanded="showRosterMenu ? isMenuOpen : undefined"
    :aria-haspopup="showRosterMenu ? 'menu' : undefined"
    @click="showRosterMenu && ($event.stopPropagation(), toggleRosterMenu())"
    @keydown.enter.stop.prevent="showRosterMenu && toggleRosterMenu()"
    @keydown.space.stop.prevent="showRosterMenu && toggleRosterMenu()"
  >
    <div 
      v-for="(item, index) in visibleItems" 
      :key="item.id || index"
      class="qmt-avatar-group__item"
    >
      <BaseAvatar
        :src="item.src"
        :name="item.name"
        :text="item.text"
        :size="size"
        shape="circle"
        :status="item.status"
      />
    </div>

    <!-- Remaining +N counter -->
    <div 
      v-if="remainingCount > 0" 
      class="qmt-avatar-group__item qmt-avatar-group__overflow"
    >
      <div 
        class="qmt-avatar-group__counter" 
        :class="`qmt-avatar-group__counter--${size}`"
      >
        +{{ remainingCount }}
      </div>
    </div>

    <!-- Text beside the avatars, part of the same button -->
    <slot name="label" />

    <Teleport to="body">
      <div
        v-if="showRosterMenu && isMenuOpen"
        ref="menuRef"
        class="qmt-avatar-roster-menu"
        :style="{ top: `${menuCoords.top}px`, left: `${menuCoords.left}px` }"
        role="menu"
        @click.stop
      >
        <div class="qmt-avatar-roster-menu__header">
          <span class="qmt-avatar-roster-menu__title">{{ rosterTitle }}</span>
          <span class="qmt-avatar-roster-menu__count">{{ items.length }}</span>
        </div>

        <div class="qmt-avatar-roster-menu__list">
          <div
            v-for="(item, idx) in items"
            :key="item.id || idx"
            class="qmt-avatar-roster-menu__row"
          >
            <BaseAvatar
              :src="item.src"
              :name="item.name"
              :text="item.text"
              size="sm"
              shape="circle"
            />
            <div class="qmt-avatar-roster-menu__meta">
              <span class="qmt-avatar-roster-menu__name">{{ item.name || item.text || 'Member' }}</span>
              <span v-if="item.role || item.subtitle" class="qmt-avatar-roster-menu__role">
                {{ item.role || item.subtitle }}
              </span>
              <span v-if="item.note" class="qmt-avatar-roster-menu__role">{{ item.note }}</span>
            </div>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.qmt-avatar-group {
  display: inline-flex;
  align-items: center;
  flex-direction: row;
  line-height: 0;
}

.qmt-avatar-group--interactive {
  cursor: pointer;
  border-radius: 9999px;
  outline: none;
}

.qmt-avatar-group--interactive:focus-visible {
  box-shadow: 0 0 0 3px var(--qmt-color-focus-ring-brand, #e1eefd);
}

.qmt-avatar-group__item {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  aspect-ratio: 1 / 1;
  line-height: 0;
  border-radius: 9999px;
  box-shadow: 0 0 0 2px var(--alias-color-background-surface-elevated, #ffffff);
  transition: transform 0.15s ease, z-index 0.15s ease;
}

.qmt-avatar-group__item:hover {
  transform: translateY(-2px);
  z-index: 10;
}

/* Overlap spacing */
.qmt-avatar-group--xs .qmt-avatar-group__item:not(:first-child) {
  margin-left: -6px;
}

.qmt-avatar-group--sm .qmt-avatar-group__item:not(:first-child) {
  margin-left: -8px;
}

.qmt-avatar-group--md .qmt-avatar-group__item:not(:first-child) {
  margin-left: -10px;
}

.qmt-avatar-group--lg .qmt-avatar-group__item:not(:first-child) {
  margin-left: -12px;
}

/* Counter pill */
.qmt-avatar-group__counter {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  aspect-ratio: 1 / 1;
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-secondary, #404040);
  border-radius: 9999px;
  font-family: var(--qmt-font-family-sans);
  font-weight: 600;
  line-height: 1;
  user-select: none;
}

.qmt-avatar-group__counter--xs {
  width: 24px;
  height: 24px;
  font-size: var(--qmt-font-size-xs, 11px);
}

.qmt-avatar-group__counter--sm {
  width: 32px;
  height: 32px;
  font-size: var(--qmt-font-size-xs, 11px);
}

.qmt-avatar-group__counter--md {
  width: 40px;
  height: 40px;
  font-size: var(--qmt-font-size-sm, 13px);
}

.qmt-avatar-group__counter--lg {
  width: 48px;
  height: 48px;
  font-size: var(--qmt-font-size-md, 14px);
}
</style>

<style>
.qmt-avatar-roster-menu {
  position: fixed;
  z-index: 10040;
  width: 272px;
  max-width: calc(100vw - 24px);
  background-color: var(--qmt-dropdown-panel-bg, var(--alias-color-background-surface-elevated, #ffffff));
  border: 1px solid var(--qmt-dropdown-panel-border, var(--alias-color-border-subtle, #e5e5e5));
  border-radius: 12px;
  box-shadow:
    0 12px 24px -4px var(--qmt-color-shadow-medium, rgba(10, 13, 18, 0.14)),
    0 4px 8px -2px var(--qmt-color-shadow-faint, rgba(10, 13, 18, 0.06));
  overflow: hidden;
  box-sizing: border-box;
  font-family: var(--qmt-font-family-sans);
}

.qmt-avatar-roster-menu__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.qmt-avatar-roster-menu__title {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.qmt-avatar-roster-menu__count {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  color: var(--alias-color-text-tertiary, #737373);
  font-variant-numeric: tabular-nums;
  flex-shrink: 0;
}

.qmt-avatar-roster-menu__list {
  display: flex;
  flex-direction: column;
  max-height: 260px;
  overflow-y: auto;
  padding: 6px;
  gap: 2px;
}

.qmt-avatar-roster-menu__row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 8px;
  border-radius: 8px;
  transition: background-color 0.12s ease;
}

.qmt-avatar-roster-menu__row:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
}

.qmt-avatar-roster-menu__meta {
  display: flex;
  flex-direction: column;
  min-width: 0;
  gap: 1px;
}

.qmt-avatar-roster-menu__name {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  line-height: 18px;
  color: var(--alias-color-text-secondary, #404040);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.qmt-avatar-roster-menu__role {
  font-size: var(--qmt-font-size-xs, 11px);
  line-height: 16px;
  color: var(--alias-color-text-tertiary, #737373);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
