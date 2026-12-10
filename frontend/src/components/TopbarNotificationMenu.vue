<!--
  Authoritative QMT Topbar Notification Popover & Full Drawer
  ===========================================================
  Informed by Figma `Haleta-Systems` nodes `2218:16696` (Message-Modal) and `1120:10252`
  (Message Container variants), rebuilt strictly with current QMT components & CSS tokens:
  - Header CTA: `<AppButton variant="tertiary-color" size="sm">` + `CheckCheck`
  - Module filter: Secondary underline `<UnderlineTabs size="sm" color="brand">` (Figma `5578:110` / `2218:16706`)
  - Row quick actions on hover: `<AppButton variant="secondary-gray-circle" size="xs" :iconOnly="true">`
  - Footer CTA: `<AppButton variant="secondary-gray" size="md">` opening `<BaseDrawer position="right">`
  - Full drawer uses 2-tier Primary `<BaseTabs type="rounded">` + Secondary `<UnderlineTabs>`
-->
<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, type Component } from 'vue';
import { useRouter } from 'vue-router';
import {
  BellOff,
  Box,
  Check,
  CheckCheck,
  Maximize2,
  Pin,
  RotateCcw,
  Search,
  ShoppingCart,
  Users
} from 'lucide-vue-next';
import AppButton from './AppButton.vue';
import BaseBadge from './BaseBadge.vue';
import BaseDrawer from './BaseDrawer.vue';
import BaseTabs, { type BaseTabItem } from './BaseTabs.vue';
import UnderlineTabs, { type UnderlineTabItem } from './UnderlineTabs.vue';
import FormInput from './FormInput.vue';
import {
  useNotifications,
  type NotificationItem,
  type NotificationModule
} from '../composables/useNotifications';
import { useToast } from '../composables/useToast';

type ModuleTabKey = 'all' | NotificationModule;
type DrawerScopeTabKey = 'all' | 'unread' | 'pinned' | 'dismissed';

const props = withDefaults(
  defineProps<{
    align?: 'left' | 'right';
  }>(),
  {
    align: 'right'
  }
);

const router = useRouter();
const { toast } = useToast();
const {
  allNotifications,
  activeNotifications,
  unreadCount,
  togglePin,
  markRead,
  markReadOrDismiss,
  restoreNotification,
  markAllAsRead
} = useNotifications();

const isOpen = ref(false);
const showAllDrawer = ref(false);
const activeModuleTab = ref<ModuleTabKey>('all');
const drawerScopeTab = ref<DrawerScopeTabKey>('all');
const drawerModuleTab = ref<ModuleTabKey>('all');
const drawerSearch = ref('');

const triggerWrapRef = ref<HTMLElement | null>(null);
const panelRef = ref<HTMLElement | null>(null);
const panelStyle = ref<Record<string, string>>({});

// Subscribed ERP modules matching Home.vue & AppSidebar.vue
const popoverModuleTabs: UnderlineTabItem<ModuleTabKey>[] = [
  { id: 'all', label: 'All Modules' },
  { id: 'procurement', label: 'Procurement' },
  { id: 'hr', label: 'HR' },
  { id: 'inventory', label: 'Inventory' }
];

const drawerModuleTabs: UnderlineTabItem<ModuleTabKey>[] = [
  { id: 'all', label: 'All Modules' },
  { id: 'procurement', label: 'Procurement' },
  { id: 'hr', label: 'Human Resources' },
  { id: 'inventory', label: 'Inventory' }
];

const drawerScopeTabs = computed<BaseTabItem<DrawerScopeTabKey>[]>(() => [
  { id: 'all', label: 'All' },
  {
    id: 'unread',
    label: 'Unread',
    count: unreadCount.value > 0 ? unreadCount.value : undefined,
    countColor: 'primary'
  },
  { id: 'pinned', label: 'Pinned' },
  { id: 'dismissed', label: 'Dismissed' }
]);

// Module icon tiles aligned 1:1 with Home.vue QMT semantic tokens
const getModuleMeta = (
  item: NotificationItem
): { icon: Component; tileClass: string; label: string } => {
  if (item.module === 'procurement') {
    return { icon: ShoppingCart, tileClass: 'notif-tile--procurement', label: 'Procurement' };
  }
  if (item.module === 'hr') {
    return { icon: Users, tileClass: 'notif-tile--hr', label: 'HR' };
  }
  return { icon: Box, tileClass: 'notif-tile--inventory', label: 'Inventory' };
};

const filteredPopoverItems = computed(() => {
  if (activeModuleTab.value === 'all') return activeNotifications.value;
  return activeNotifications.value.filter((n) => n.module === activeModuleTab.value);
});

const pinnedItems = computed(() => filteredPopoverItems.value.filter((n) => n.pinned));
const todayItems = computed(() =>
  filteredPopoverItems.value.filter((n) => !n.pinned && n.group === 'today')
);
const yesterdayItems = computed(() =>
  filteredPopoverItems.value.filter((n) => !n.pinned && n.group === 'yesterday')
);

const filteredDrawerItems = computed(() => {
  const q = drawerSearch.value.trim().toLowerCase();
  return allNotifications.value.filter((item) => {
    if (drawerScopeTab.value === 'all' && item.dismissed) return false;
    if (drawerScopeTab.value === 'unread' && (item.read || item.dismissed)) return false;
    if (drawerScopeTab.value === 'pinned' && (!item.pinned || item.dismissed)) return false;
    if (drawerScopeTab.value === 'dismissed' && !item.dismissed) return false;
    if (drawerModuleTab.value !== 'all' && item.module !== drawerModuleTab.value) return false;
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.module.toLowerCase().includes(q)
    );
  });
});

const updatePosition = () => {
  const trigger = triggerWrapRef.value;
  if (!trigger) return;
  const rect = trigger.getBoundingClientRect();
  const panelWidth = Math.min(424, window.innerWidth - 24);

  let left = props.align === 'right' ? rect.right - panelWidth : rect.left;
  if (left + panelWidth > window.innerWidth - 12) {
    left = Math.max(12, window.innerWidth - panelWidth - 12);
  }
  if (left < 12) left = 12;

  panelStyle.value = {
    position: 'fixed',
    top: `${rect.bottom + 8}px`,
    left: `${left}px`,
    width: `${panelWidth}px`,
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

const handleMarkAllRead = () => {
  if (unreadCount.value === 0) return;
  markAllAsRead();
  toast.success('All notifications marked as read.');
};

const handleCheckItem = (item: NotificationItem) => {
  const outcome = markReadOrDismiss(item.id);
  if (outcome === 'read') {
    toast.info(`"${item.title}" marked as read.`);
  } else if (outcome === 'dismissed') {
    toast.info(`"${item.title}" cleared from inbox.`);
  }
};

const handlePinItem = (item: NotificationItem) => {
  const wasPinned = item.pinned;
  togglePin(item.id);
  toast.info(wasPinned ? `Unpinned "${item.title}".` : `Pinned "${item.title}" to top.`);
};

const handleOpenItem = (item: NotificationItem) => {
  markRead(item.id);
  close();
  showAllDrawer.value = false;
  if (item.route) {
    router.push(item.route);
  }
};

const handleRestoreItem = (item: NotificationItem) => {
  restoreNotification(item.id);
  toast.success(`Restored "${item.title}" to inbox.`);
};

const openAllNotifications = () => {
  drawerModuleTab.value = activeModuleTab.value;
  drawerScopeTab.value = 'all';
  close();
  showAllDrawer.value = true;
};

const handleOutsideClick = (event: MouseEvent) => {
  if (!isOpen.value) return;
  const target = event.target as Node | null;
  if (!target) return;
  if (triggerWrapRef.value?.contains(target)) return;
  if (panelRef.value?.contains(target)) return;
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
  <div ref="triggerWrapRef" class="notif-trigger-wrap">
    <slot name="trigger" :toggle="toggle" :is-open="isOpen" :unread-count="unreadCount" />

    <Teleport to="body">
      <Transition name="qmt-popover-fade">
        <section
          v-if="isOpen"
          ref="panelRef"
          class="notif-panel"
          :style="panelStyle"
          role="dialog"
          aria-label="Notifications"
        >
          <!-- Header (Figma 2218:16697) -->
          <div class="notif-header">
            <h3 class="notif-title">Notifications</h3>
            <AppButton
              variant="tertiary-color"
              size="sm"
              :disabled="unreadCount === 0"
              @click="handleMarkAllRead"
            >
              Mark all as read
              <template #icon-right>
                <CheckCheck :size="16" />
              </template>
            </AppButton>
          </div>

          <!-- Secondary Module Filter Tabs (QMT UnderlineTabs 5578:110, matching Figma 2218:16706) -->
          <div class="notif-tabs-wrap">
            <UnderlineTabs
              v-model="activeModuleTab"
              :tabs="popoverModuleTabs"
              size="sm"
              color="brand"
              :show-bottom-border="false"
              :show-count="false"
              :show-scroll-arrows="true"
            />
          </div>

          <!-- Scrollable Grouped Feed -->
          <div class="notif-body">
            <!-- PINNED -->
            <template v-if="pinnedItems.length > 0">
              <div class="notif-group-header">
                <Pin :size="13" class="notif-group-pin-icon" />
                <span>Pinned</span>
              </div>
              <div
                v-for="item in pinnedItems"
                :key="item.id"
                class="notif-row"
                :class="{ 'is-unread': !item.read }"
                role="button"
                tabindex="0"
                @click="handleOpenItem(item)"
                @keydown.enter.prevent="handleOpenItem(item)"
              >
                <div class="notif-tile" :class="getModuleMeta(item).tileClass">
                  <component :is="getModuleMeta(item).icon" :size="14" />
                </div>
                <div class="notif-content">
                  <div class="notif-row-head">
                    <div class="notif-row-title-wrap">
                      <span class="notif-row-title">{{ item.title }}</span>
                      <span v-if="!item.read" class="notif-unread-dot" aria-label="Unread" />
                    </div>
                    <div class="notif-row-actions" @click.stop>
                      <AppButton
                        variant="secondary-gray-circle"
                        size="xs"
                        :icon-only="true"
                        :title="item.read ? 'Dismiss notification' : 'Mark as read'"
                        :aria-label="item.read ? 'Dismiss notification' : 'Mark as read'"
                        @click="handleCheckItem(item)"
                      >
                        <Check :size="14" />
                      </AppButton>
                      <AppButton
                        variant="secondary-gray-circle"
                        size="xs"
                        :icon-only="true"
                        :active="true"
                        title="Unpin notification"
                        aria-label="Unpin notification"
                        @click="handlePinItem(item)"
                      >
                        <Pin :size="14" />
                      </AppButton>
                    </div>
                  </div>
                  <p class="notif-row-desc">{{ item.description }}</p>
                  <div class="notif-row-meta">
                    <span>{{ item.timeLabel }}</span>
                    <span class="notif-pin-meta">
                      <Pin :size="12" class="notif-pin-meta-icon" />
                      <span>{{ item.read ? 'Read' : 'Pinned' }}</span>
                    </span>
                  </div>
                </div>
              </div>
            </template>

            <!-- TODAY -->
            <template v-if="todayItems.length > 0">
              <div class="notif-group-header">
                <span>Today</span>
              </div>
              <div
                v-for="item in todayItems"
                :key="item.id"
                class="notif-row"
                :class="{ 'is-unread': !item.read }"
                role="button"
                tabindex="0"
                @click="handleOpenItem(item)"
                @keydown.enter.prevent="handleOpenItem(item)"
              >
                <div class="notif-tile" :class="getModuleMeta(item).tileClass">
                  <component :is="getModuleMeta(item).icon" :size="14" />
                </div>
                <div class="notif-content">
                  <div class="notif-row-head">
                    <div class="notif-row-title-wrap">
                      <span class="notif-row-title">{{ item.title }}</span>
                      <span v-if="!item.read" class="notif-unread-dot" aria-label="Unread" />
                    </div>
                    <div class="notif-row-actions" @click.stop>
                      <AppButton
                        variant="secondary-gray-circle"
                        size="xs"
                        :icon-only="true"
                        title="Mark as read and dismiss"
                        aria-label="Mark as read and dismiss"
                        @click="handleCheckItem(item)"
                      >
                        <Check :size="14" />
                      </AppButton>
                      <AppButton
                        variant="secondary-gray-circle"
                        size="xs"
                        :icon-only="true"
                        title="Pin to top"
                        aria-label="Pin to top"
                        @click="handlePinItem(item)"
                      >
                        <Pin :size="14" />
                      </AppButton>
                    </div>
                  </div>
                  <p class="notif-row-desc">{{ item.description }}</p>
                  <div class="notif-row-meta">
                    <span>{{ item.timeLabel }}</span>
                  </div>
                </div>
              </div>
            </template>

            <!-- YESTERDAY -->
            <template v-if="yesterdayItems.length > 0">
              <div class="notif-group-header">
                <span>Yesterday</span>
              </div>
              <div
                v-for="item in yesterdayItems"
                :key="item.id"
                class="notif-row"
                :class="{ 'is-unread': !item.read }"
                role="button"
                tabindex="0"
                @click="handleOpenItem(item)"
                @keydown.enter.prevent="handleOpenItem(item)"
              >
                <div class="notif-tile" :class="getModuleMeta(item).tileClass">
                  <component :is="getModuleMeta(item).icon" :size="14" />
                </div>
                <div class="notif-content">
                  <div class="notif-row-head">
                    <div class="notif-row-title-wrap">
                      <span class="notif-row-title">{{ item.title }}</span>
                      <span v-if="!item.read" class="notif-unread-dot" aria-label="Unread" />
                    </div>
                    <div class="notif-row-actions" @click.stop>
                      <AppButton
                        variant="secondary-gray-circle"
                        size="xs"
                        :icon-only="true"
                        title="Mark as read and dismiss"
                        aria-label="Mark as read and dismiss"
                        @click="handleCheckItem(item)"
                      >
                        <Check :size="14" />
                      </AppButton>
                      <AppButton
                        variant="secondary-gray-circle"
                        size="xs"
                        :icon-only="true"
                        title="Pin to top"
                        aria-label="Pin to top"
                        @click="handlePinItem(item)"
                      >
                        <Pin :size="14" />
                      </AppButton>
                    </div>
                  </div>
                  <p class="notif-row-desc">{{ item.description }}</p>
                  <div class="notif-row-meta">
                    <span>{{ item.timeLabel }}</span>
                  </div>
                </div>
              </div>
            </template>

            <!-- Empty State -->
            <div v-if="filteredPopoverItems.length === 0" class="notif-empty">
              <BellOff :size="22" class="notif-empty-icon" />
              <p class="notif-empty-title">All caught up</p>
              <p class="notif-empty-desc">No active notifications for this module.</p>
            </div>
          </div>

          <!-- Footer (Figma 2218:16724) -->
          <div class="notif-footer">
            <AppButton variant="secondary-gray" size="md" @click="openAllNotifications">
              <template #icon-left>
                <Maximize2 :size="15" />
              </template>
              View All Notifications
            </AppButton>
          </div>
        </section>
      </Transition>
    </Teleport>

    <!-- Full Notifications History Right Drawer (Surface Escalation Law) -->
    <BaseDrawer
      v-model:show="showAllDrawer"
      position="right"
      width="540px"
      title="Notifications"
      :body-padding="false"
    >
      <template #badge>
        <BaseBadge :color="unreadCount > 0 ? 'primary' : 'success'" size="sm">
          {{ unreadCount > 0 ? `${unreadCount} unread` : 'All read' }}
        </BaseBadge>
      </template>

      <template #header-actions>
        <AppButton
          variant="tertiary-color"
          size="sm"
          :disabled="unreadCount === 0"
          @click="handleMarkAllRead"
        >
          Mark all as read
          <template #icon-right>
            <CheckCheck :size="15" />
          </template>
        </AppButton>
      </template>

      <div class="drawer-controls">
        <BaseTabs
          v-model="drawerScopeTab"
          :tabs="drawerScopeTabs"
          type="rounded"
          size="sm"
          :full-width="true"
        />
        <FormInput
          v-model="drawerSearch"
          :icon="Search"
          placeholder="Search notifications..."
        />
      </div>

      <div class="drawer-subtabs">
        <UnderlineTabs
          v-model="drawerModuleTab"
          :tabs="drawerModuleTabs"
          size="sm"
          color="brand"
          :show-bottom-border="false"
          :show-count="false"
          :show-scroll-arrows="true"
        />
      </div>

      <div class="drawer-list">
        <div
          v-for="item in filteredDrawerItems"
          :key="item.id"
          class="notif-row notif-row--drawer"
          :class="{ 'is-unread': !item.read && !item.dismissed }"
          role="button"
          tabindex="0"
          @click="handleOpenItem(item)"
          @keydown.enter.prevent="handleOpenItem(item)"
        >
          <div class="notif-tile" :class="getModuleMeta(item).tileClass">
            <component :is="getModuleMeta(item).icon" :size="14" />
          </div>
          <div class="notif-content">
            <div class="notif-row-head">
              <div class="notif-row-title-wrap">
                <span class="notif-row-title">{{ item.title }}</span>
                <span
                  v-if="!item.read && !item.dismissed"
                  class="notif-unread-dot"
                  aria-label="Unread"
                />
              </div>
              <div class="notif-row-actions" @click.stop>
                <AppButton
                  v-if="item.dismissed"
                  variant="secondary-gray-circle"
                  size="xs"
                  :icon-only="true"
                  title="Restore to inbox"
                  aria-label="Restore to inbox"
                  @click="handleRestoreItem(item)"
                >
                  <RotateCcw :size="14" />
                </AppButton>
                <template v-else>
                  <AppButton
                    variant="secondary-gray-circle"
                    size="xs"
                    :icon-only="true"
                    :title="item.pinned && !item.read ? 'Mark as read' : 'Mark as read and dismiss'"
                    :aria-label="item.pinned && !item.read ? 'Mark as read' : 'Mark as read and dismiss'"
                    @click="handleCheckItem(item)"
                  >
                    <Check :size="14" />
                  </AppButton>
                  <AppButton
                    variant="secondary-gray-circle"
                    size="xs"
                    :icon-only="true"
                    :active="item.pinned"
                    :title="item.pinned ? 'Unpin notification' : 'Pin to top'"
                    :aria-label="item.pinned ? 'Unpin notification' : 'Pin to top'"
                    @click="handlePinItem(item)"
                  >
                    <Pin :size="14" />
                  </AppButton>
                </template>
              </div>
            </div>
            <p class="notif-row-desc">{{ item.description }}</p>
            <div class="notif-row-meta">
              <span>{{ getModuleMeta(item).label }}</span>
              <span class="notif-meta-sep">·</span>
              <span>{{ item.timeLabel }}</span>
              <span v-if="item.pinned && !item.dismissed" class="notif-pin-meta">
                <Pin :size="12" class="notif-pin-meta-icon" />
                <span>{{ item.read ? 'Read' : 'Pinned' }}</span>
              </span>
            </div>
          </div>
        </div>

        <div v-if="filteredDrawerItems.length === 0" class="notif-empty notif-empty--drawer">
          <BellOff :size="24" class="notif-empty-icon" />
          <p class="notif-empty-title">No notifications found</p>
          <p class="notif-empty-desc">Try switching filters or clearing your search.</p>
        </div>
      </div>
    </BaseDrawer>
  </div>
</template>

<style scoped>
.notif-trigger-wrap {
  position: relative;
  display: inline-flex;
  align-items: center;
}

.notif-panel {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
  box-shadow:
    0 12px 24px -4px var(--qmt-color-shadow-medium, rgba(10, 13, 18, 0.14)),
    0 4px 8px -2px var(--qmt-color-shadow-faint, rgba(10, 13, 18, 0.06));
  display: flex;
  flex-direction: column;
  overflow: hidden;
  font-family: var(--qmt-font-family-sans, 'Inter', sans-serif);
  box-sizing: border-box;
}

.notif-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--alias-spacing-lg, 12px);
  padding: var(--alias-spacing-2xl, 20px) var(--alias-spacing-3xl, 24px) var(--alias-spacing-lg, 12px);
  background: transparent;
}

.notif-title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  line-height: 30px;
  letter-spacing: -0.01em;
  color: var(--alias-color-text-secondary, #404040);
  background: transparent;
}

.notif-tabs-wrap {
  padding: 0 var(--alias-spacing-3xl, 24px);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background: transparent;
}

.notif-tabs-wrap :deep(.qmt-tabs-container),
.drawer-subtabs :deep(.qmt-tabs-container) {
  margin-bottom: -1px;
}

.notif-body {
  max-height: 400px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
}

.notif-group-header {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: var(--alias-spacing-md, 8px) var(--alias-spacing-xl, 16px);
  background-color: var(--alias-color-background-primary, #fafafa);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  font-size: 11px;
  font-weight: 600;
  line-height: 16px;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--alias-color-text-secondary, #404040);
}

.notif-group-pin-icon {
  color: var(--alias-color-icon-brand, #0b529c);
  flex-shrink: 0;
}

/* Notification Row (Figma 1120:10252) */
.notif-row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 12px var(--alias-spacing-xl, 16px);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  cursor: pointer;
  transition: background-color 0.14s ease;
  outline: none;
}

.notif-row:last-child {
  border-bottom: none;
}

.notif-row:hover,
.notif-row:focus-visible {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.notif-row--drawer {
  padding: 14px var(--alias-spacing-3xl, 24px);
}

.notif-tile {
  width: 28px;
  height: 28px;
  border-radius: var(--alias-radius-md, 6px);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin-top: 1px;
}

.notif-tile--inventory {
  background-color: var(--alias-color-background-brand-blue-surface, #f1f7fe);
  color: var(--alias-color-icon-brand, #0b529c);
}

.notif-tile--procurement {
  background-color: var(--alias-color-background-success-surface, #ecfdf5);
  color: var(--alias-color-icon-success, #009966);
}

.notif-tile--hr {
  background-color: var(--alias-color-background-accent-primary-surface-default, #faf5ff);
  color: var(--alias-color-text-accent-primary-default, #8200db);
}

.notif-content {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
  background: transparent;
}

.notif-row-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 28px;
  background: transparent;
}

.notif-row-title-wrap {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  background: transparent;
}

.notif-row-title {
  font-size: 14px;
  font-weight: 600;
  line-height: 20px;
  color: var(--alias-color-text-secondary, #404040);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  background: transparent;
}

.notif-unread-dot {
  width: 6px;
  height: 6px;
  border-radius: 9999px;
  background-color: var(--alias-color-brand-blue-primary, #0b529c);
  flex-shrink: 0;
}

.notif-row-actions {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.14s ease;
}

.notif-row:hover .notif-row-actions,
.notif-row:focus-within .notif-row-actions {
  opacity: 1;
  pointer-events: auto;
}

.notif-row-desc {
  margin: 0;
  font-size: 12px;
  font-weight: 400;
  line-height: 18px;
  color: var(--alias-color-text-tertiary, #737373);
  background: transparent;
}

.notif-row-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 2px;
  font-size: 12px;
  font-weight: 400;
  line-height: 18px;
  color: var(--alias-color-text-tertiary, #737373);
  background: transparent;
}

.notif-meta-sep {
  color: var(--alias-color-text-disabled, #a1a1a1);
}

.notif-pin-meta {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  color: var(--alias-color-brand-blue-primary, #0b529c);
  font-weight: 500;
  background: transparent;
}

.notif-pin-meta-icon {
  color: var(--alias-color-icon-brand, #0b529c);
  flex-shrink: 0;
}

.notif-empty {
  padding: 36px 24px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: 6px;
  background: transparent;
}

.notif-empty--drawer {
  padding: 56px 24px;
}

.notif-empty-icon {
  color: var(--alias-color-icon-tertiary, #737373);
  margin-bottom: 4px;
}

.notif-empty-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.notif-empty-desc {
  margin: 0;
  font-size: 12px;
  color: var(--alias-color-text-tertiary, #737373);
}

.notif-footer {
  padding: var(--alias-spacing-lg, 12px) var(--alias-spacing-3xl, 24px);
  background-color: var(--alias-color-background-primary, #fafafa);
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  display: flex;
  align-items: center;
  justify-content: center;
}

/* Full History Drawer controls */
.drawer-controls {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px 24px 12px;
}

.drawer-subtabs {
  padding: 0 24px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.drawer-list {
  display: flex;
  flex-direction: column;
}

/* Popover animation */
.qmt-popover-fade-enter-active,
.qmt-popover-fade-leave-active {
  transition: opacity 0.14s ease, transform 0.16s cubic-bezier(0.16, 1, 0.3, 1);
}

.qmt-popover-fade-enter-from,
.qmt-popover-fade-leave-to {
  opacity: 0;
  transform: translateY(-6px) scale(0.98);
}
</style>
