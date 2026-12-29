<!--
  Authoritative QMT BaseDropdownMenu Component (Figma 3345:2 / 5338:672)
  =======================================================================
  WHEN TO USE (SCENARIOS & PLACES):
  - Standard popover dropdown menu for Filter buttons, 3-dot (`MoreVertical`) action menus,
    section headers (e.g., Activity Log header), and table row action menus.
  - Uses QMT `--qmt-dropdown-*` design tokens from `src/style.css`.
  - Teleports menu panel to `body` with viewport-aware positioning so it never clips
    inside `overflow: hidden` cards or `overflow-x: auto` table wrappers.

  WHEN NOT TO USE:
  - DO NOT use for form field lookups/selectors (use `FormSelect.vue` or `FormCombobox.vue`).
-->
<script setup lang="ts">
import { ref, computed, nextTick, onMounted, onUnmounted, type Component } from 'vue';
import { Check } from 'lucide-vue-next';

export type DropdownMenuItemTone = 'default' | 'danger' | 'warning' | 'success';

export interface DropdownMenuItem {
  key: string;
  label?: string;
  sectionLabel?: string;
  icon?: Component;
  iconSrc?: string;
  selected?: boolean;
  destructive?: boolean;
  tone?: DropdownMenuItemTone;
  disabled?: boolean;
  /** Shown on hover while the item is disabled. */
  disabledReason?: string;
  divider?: boolean;
  onClick?: () => void;
}

interface NormalizedDropdownMenuItem extends DropdownMenuItem {
  resolvedTone?: DropdownMenuItemTone;
  isLifecycle?: boolean;
}

const DANGER_ACTION_RE =
  /^(delete|remove|cancel|void|reject|withdraw|terminate|blacklist|revoke|disqualify|mark disqualified|logout|log out|sign out|discard|clear form|force close|write off|exclude|call bond|forfeit|end tenure|recall)\b/i;

const WARNING_ACTION_RE =
  /^(deactivate|suspend|freeze|hold|place on|put on hold|disable|mark inactive|pause|short-close|close(?:\s|$)|permanently close|return(?:\s+(?:document|draft|for|to|line))?|partial reject|lock(?:\s|$)|re-lock)\b/i;

const SUCCESS_ACTION_RE =
  /^(activate|reactivate|restore|reinstate|reopen|temporarily reopen|unlock|unfreeze|unsuspend|enable|mark active|approve(?:\s|$)|release(?:\s|$))\b/i;

const resolveItemTone = (item: DropdownMenuItem, allowAutoClassify: boolean): DropdownMenuItemTone => {
  if (item.tone) return item.tone;
  if (item.destructive) return 'danger';
  if (!allowAutoClassify) return 'default';
  const lbl = (item.label || '').trim();
  if (!lbl) return 'default';
  if (DANGER_ACTION_RE.test(lbl)) return 'danger';
  if (WARNING_ACTION_RE.test(lbl)) return 'warning';
  if (SUCCESS_ACTION_RE.test(lbl)) return 'success';
  return 'default';
};

const props = withDefaults(
  defineProps<{
    items: DropdownMenuItem[];
    align?: 'left' | 'right';
    minWidth?: string;
    closeOnSelect?: boolean;
  }>(),
  {
    align: 'right',
    minWidth: '164px',
    closeOnSelect: true
  }
);

const normalizedItems = computed<NormalizedDropdownMenuItem[]>(() => {
  const raw = props.items || [];
  const hasSelection = raw.some((item) => item.selected !== undefined);
  const hasSections = raw.some((item) => Boolean(item.sectionLabel));
  const isActionMenu = !hasSelection && !hasSections;

  if (!isActionMenu) {
    return raw.map((item) => {
      if (item.divider || item.sectionLabel) return item;
      const tone = resolveItemTone(item, false);
      return {
        ...item,
        resolvedTone: tone,
        isLifecycle: tone !== 'default'
      };
    });
  }

  const topBucket: NormalizedDropdownMenuItem[] = [];
  const bottomBucket: NormalizedDropdownMenuItem[] = [];
  let pendingTopDivider: DropdownMenuItem | null = null;

  for (const item of raw) {
    if (item.divider) {
      if (topBucket.length > 0) {
        pendingTopDivider = item;
      }
      continue;
    }

    const tone = resolveItemTone(item, true);
    if (tone === 'default') {
      if (pendingTopDivider) {
        topBucket.push(pendingTopDivider);
        pendingTopDivider = null;
      }
      topBucket.push({
        ...item,
        resolvedTone: 'default',
        isLifecycle: false
      });
    } else {
      pendingTopDivider = null;
      bottomBucket.push({
        ...item,
        resolvedTone: tone,
        isLifecycle: true
      });
    }
  }

  if (topBucket.length > 0 && bottomBucket.length > 0) {
    return [
      ...topBucket,
      { key: '__qmt-lifecycle-divider', divider: true },
      ...bottomBucket
    ];
  }
  return [...topBucket, ...bottomBucket];
});

const emit = defineEmits<{
  (e: 'select', item: DropdownMenuItem): void;
  (e: 'open'): void;
  (e: 'close'): void;
}>();

const isOpen = ref(false);
const triggerWrapRef = ref<HTMLElement | null>(null);
const menuRef = ref<HTMLElement | null>(null);
const menuStyle = ref<Record<string, string>>({});

const updatePosition = () => {
  const trigger = triggerWrapRef.value;
  if (!trigger) return;
  const rect = trigger.getBoundingClientRect();
  const menuEl = menuRef.value;
  const menuHeight = menuEl ? menuEl.offsetHeight : 180;
  const menuWidth = menuEl ? menuEl.offsetWidth : parseInt(props.minWidth, 10) || 164;

  const spaceBelow = window.innerHeight - rect.bottom;
  const openUpward = spaceBelow < menuHeight + 8 && rect.top > menuHeight + 8;

  let top = openUpward ? Math.max(8, rect.top - menuHeight - 6) : rect.bottom + 6;
  let left = props.align === 'right' ? rect.right - menuWidth : rect.left;

  if (left + menuWidth > window.innerWidth - 8) {
    left = Math.max(8, window.innerWidth - menuWidth - 8);
  }
  if (left < 8) {
    left = 8;
  }

  menuStyle.value = {
    position: 'fixed',
    top: `${top}px`,
    left: `${left}px`,
    minWidth: props.minWidth,
    zIndex: '99999'
  };
};

const close = () => {
  if (!isOpen.value) return;
  isOpen.value = false;
  emit('close');
};

const open = () => {
  if (isOpen.value) return;
  isOpen.value = true;
  emit('open');
  updatePosition();
  nextTick(updatePosition);
};

const toggle = () => {
  if (isOpen.value) close();
  else open();
};

const handleItemClick = (item: DropdownMenuItem) => {
  if (item.disabled || item.divider || item.sectionLabel) return;
  item.onClick?.();
  emit('select', item);
  if (props.closeOnSelect) {
    close();
  }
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
    close();
  }
};

const handleScrollOrResize = () => {
  if (isOpen.value) {
    close();
  }
};

onMounted(() => {
  document.addEventListener('click', handleOutsideClick, true);
  document.addEventListener('keydown', handleKeydown);
  window.addEventListener('scroll', handleScrollOrResize, true);
  window.addEventListener('resize', handleScrollOrResize);
});

onUnmounted(() => {
  document.removeEventListener('click', handleOutsideClick, true);
  document.removeEventListener('keydown', handleKeydown);
  window.removeEventListener('scroll', handleScrollOrResize, true);
  window.removeEventListener('resize', handleScrollOrResize);
});

defineExpose({ open, close, toggle, isOpen });
</script>

<template>
  <div ref="triggerWrapRef" class="qmt-dropdown-trigger-wrap" @click.stop>
    <slot name="trigger" :isOpen="isOpen" :toggle="toggle" :close="close" />

    <Teleport to="body">
      <div
        v-if="isOpen"
        ref="menuRef"
        class="qmt-dropdown-panel"
        role="menu"
        :style="menuStyle"
        @click.stop
      >
        <template v-for="item in normalizedItems" :key="item.key">
          <div v-if="item.divider" class="qmt-dropdown-separator" role="separator" />
          <div v-else-if="item.sectionLabel" class="qmt-dropdown-section">
            {{ item.sectionLabel }}
          </div>
          <button
            v-else
            type="button"
            role="menuitem"
            class="qmt-dropdown-item"
            :class="{
              'is-selected': item.selected,
              'is-lifecycle': item.isLifecycle,
              'is-tone-danger': item.resolvedTone === 'danger',
              'is-tone-warning': item.resolvedTone === 'warning',
              'is-tone-success': item.resolvedTone === 'success',
              'is-disabled': item.disabled
            }"
            :disabled="item.disabled"
            :title="item.disabled ? item.disabledReason : undefined"
            @click="handleItemClick(item)"
          >
            <img
              v-if="item.iconSrc"
              :src="item.iconSrc"
              alt=""
              class="qmt-dropdown-item__flag"
            />
            <component
              :is="item.icon"
              v-else-if="item.icon"
              :size="15"
              class="qmt-dropdown-item__icon"
            />
            <span class="qmt-dropdown-item__label">{{ item.label }}</span>
            <Check
              v-if="item.selected"
              :size="15"
              class="qmt-dropdown-item__check"
            />
          </button>
        </template>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.qmt-dropdown-trigger-wrap {
  position: relative;
  display: inline-flex;
  align-items: center;
}

.qmt-dropdown-panel {
  background-color: var(--qmt-dropdown-panel-bg, #ffffff);
  border: 1px solid var(--qmt-dropdown-panel-border, #e5e5e5);
  border-radius: var(--qmt-dropdown-panel-radius, 14px);
  padding: var(--qmt-dropdown-panel-padding, 6px);
  box-shadow:
    0 12px 24px -4px var(--qmt-color-shadow-medium, rgba(10, 13, 18, 0.14)),
    0 4px 8px -2px var(--qmt-color-shadow-faint, rgba(10, 13, 18, 0.05));
  display: flex;
  flex-direction: column;
  gap: var(--qmt-dropdown-item-spacing, 2px);
  box-sizing: border-box;
}

.qmt-dropdown-separator {
  height: 1px;
  background-color: var(--qmt-dropdown-separator-color, #e5e5e5);
  margin: var(--qmt-dropdown-separator-margin-y, 5px) 4px;
}

.qmt-dropdown-section {
  padding: 6px var(--qmt-dropdown-item-padding-x, 10px) 4px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  color: var(--qmt-dropdown-section-fg, #737373);
  user-select: none;
}

.qmt-dropdown-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: var(--qmt-dropdown-item-gap, 8px);
  padding: var(--qmt-dropdown-item-padding-y, 8px) var(--qmt-dropdown-item-padding-x, 10px);
  border: none;
  border-radius: var(--qmt-dropdown-item-radius, 8px);
  background: transparent;
  color: var(--qmt-dropdown-item-fg, #404040);
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  line-height: 20px;
  text-align: left;
  cursor: pointer;
  transition: background-color 0.14s ease, color 0.14s ease;
  font-family: inherit;
  outline: none;
}

.qmt-dropdown-item:hover:not(:disabled),
.qmt-dropdown-item:focus-visible:not(:disabled) {
  background-color: var(--qmt-dropdown-item-bg-hover, #f5f5f5);
}

.qmt-dropdown-item.is-selected:not(:disabled) {
  background-color: var(--qmt-dropdown-item-bg-selected, #f5f5f5);
}

.qmt-dropdown-item.is-disabled {
  color: var(--qmt-dropdown-item-fg-disabled, #a1a1a1);
  cursor: not-allowed;
}

.qmt-dropdown-item.is-disabled .qmt-dropdown-item__icon {
  color: var(--qmt-dropdown-item-fg-disabled, #a1a1a1);
}

.qmt-dropdown-item__icon {
  color: var(--qmt-dropdown-item-icon, #404040);
  flex-shrink: 0;
  transition: color 0.14s ease;
}

.qmt-dropdown-item__flag {
  width: 20px;
  height: 14px;
  border-radius: 2px;
  object-fit: cover;
  flex-shrink: 0;
  box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.06);
}

/* Separated lifecycle / dangerous actions: calm Secondary text + Tertiary icon at rest, semantic color on hover */
.qmt-dropdown-item.is-lifecycle:not(:disabled) {
  color: var(--alias-color-text-secondary, #404040);
}

.qmt-dropdown-item.is-lifecycle:not(:disabled) .qmt-dropdown-item__icon {
  color: var(--qmt-dropdown-item-icon-lifecycle, #737373);
}

.qmt-dropdown-item.is-tone-danger:hover:not(:disabled),
.qmt-dropdown-item.is-tone-danger:focus-visible:not(:disabled) {
  background-color: var(--alias-color-background-error-surface, #fef2f2);
  color: var(--alias-color-text-error, #c10007);
}

.qmt-dropdown-item.is-tone-danger:hover:not(:disabled) .qmt-dropdown-item__icon,
.qmt-dropdown-item.is-tone-danger:focus-visible:not(:disabled) .qmt-dropdown-item__icon {
  color: var(--alias-color-icon-error, #e7000b);
}

.qmt-dropdown-item.is-tone-warning:hover:not(:disabled),
.qmt-dropdown-item.is-tone-warning:focus-visible:not(:disabled) {
  background-color: var(--alias-color-background-warning-surface, #fffbeb);
  color: var(--alias-color-text-warning, #bb4d00);
}

.qmt-dropdown-item.is-tone-warning:hover:not(:disabled) .qmt-dropdown-item__icon,
.qmt-dropdown-item.is-tone-warning:focus-visible:not(:disabled) .qmt-dropdown-item__icon {
  color: var(--alias-color-icon-warning, #e17100);
}

.qmt-dropdown-item.is-tone-success:hover:not(:disabled),
.qmt-dropdown-item.is-tone-success:focus-visible:not(:disabled) {
  background-color: var(--alias-color-background-success-surface, #ecfdf5);
  color: var(--alias-color-text-success, #007a55);
}

.qmt-dropdown-item.is-tone-success:hover:not(:disabled) .qmt-dropdown-item__icon,
.qmt-dropdown-item.is-tone-success:focus-visible:not(:disabled) .qmt-dropdown-item__icon {
  color: var(--alias-color-icon-success, #009966);
}

.qmt-dropdown-item__label {
  flex: 1;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.qmt-dropdown-item__check {
  color: var(--qmt-dropdown-item-check, #0b529c);
  flex-shrink: 0;
}
</style>
