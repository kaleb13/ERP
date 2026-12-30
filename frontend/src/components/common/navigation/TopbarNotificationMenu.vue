<!--
  Authoritative QMT Topbar Notification Popover & Full Drawer
  ===========================================================
  Informed by Figma `Haleta-Systems` nodes `2218:16696` (Message-Modal) and `1120:10252`
  (Message Container variants), rebuilt strictly with current QMT components & CSS tokens:
  - Header CTA: `<AppButton variant="tertiary-color" size="md">` + `CheckCheck`
  - Toolbar: Search (`<FormInput>`) + Filter (`<BaseDropdownMenu>`) + Sort (`<BaseDropdownMenu>`)
  - Row quick actions on hover: `<AppButton variant="secondary-gray-circle" size="xs" :iconOnly="true">`
  - Footer CTA: `<AppButton variant="secondary-gray" size="md">` opening `<BaseDrawer position="right">`
-->
<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, type Component, type Ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  ArrowUpDown,
  BellOff,
  Box,
  Check,
  CheckCheck,
  CornerUpLeft,
  Filter,
  Gauge,
  Maximize2,
  Pin,
  RotateCcw,
  Search,
  ShoppingCart,
  Users
} from 'lucide-vue-next';
import AppButton from '../ui/AppButton.vue';
import BaseBadge from '../ui/BaseBadge.vue';
import BaseDrawer from '../overlays/BaseDrawer.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../overlays/BaseDropdownMenu.vue';
import FormInput from '../forms/FormInput.vue';
import FormTextarea from '../forms/FormTextarea.vue';
import {
  useNotifications,
  type NotificationItem,
  type NotificationModule
} from '../../../composables/useNotifications';
import { useToast } from '../../../composables/useToast';

type ModuleFilterKey = 'all' | NotificationModule;
type ScopeFilterKey = 'all' | 'approvals' | 'unread' | 'pinned' | 'dismissed';
type SortOptionKey = 'newest' | 'oldest' | 'unread' | 'module' | 'title';

interface PopoverSection {
  key: string;
  label?: string;
  isPinnedHeader?: boolean;
  items: NotificationItem[];
}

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
  unreadCount,
  togglePin,
  markRead,
  markReadOrDismiss,
  restoreNotification,
  markAllAsRead,
  decideApproval
} = useNotifications();

const isOpen = ref(false);
const showAllDrawer = ref(false);

const returningNotifId = ref<string | null>(null);
const returnNote = ref('');
const returnError = ref('');

const handleApproveNotification = (item: NotificationItem) => {
  if (!item.approval) return;
  decideApproval(item.id, 'approved');
  if (returningNotifId.value === item.id) {
    returningNotifId.value = null;
    returnNote.value = '';
    returnError.value = '';
  }
  toast.success(`${item.approval.referenceCode} approved.`);
};

const startReturnNotification = (item: NotificationItem) => {
  returningNotifId.value = item.id;
  returnNote.value = '';
  returnError.value = '';
};

const cancelReturnNotification = () => {
  returningNotifId.value = null;
  returnNote.value = '';
  returnError.value = '';
};

const submitReturnNotification = (item: NotificationItem) => {
  if (!item.approval) return;
  if (!returnNote.value.trim()) {
    returnError.value = 'Return reason is required.';
    return;
  }
  const ok = decideApproval(item.id, 'returned', returnNote.value);
  if (ok) {
    toast.info(`${item.approval.referenceCode} returned with note.`);
    cancelReturnNotification();
  }
};

const popoverSearch = ref('');
const popoverScope = ref<ScopeFilterKey>('all');
const popoverModule = ref<ModuleFilterKey>('all');
const popoverSort = ref<SortOptionKey>('newest');

const drawerSearch = ref('');
const drawerScope = ref<ScopeFilterKey>('all');
const drawerModule = ref<ModuleFilterKey>('all');
const drawerSort = ref<SortOptionKey>('newest');

const triggerWrapRef = ref<HTMLElement | null>(null);
const panelRef = ref<HTMLElement | null>(null);
const panelStyle = ref<Record<string, string>>({});

// Module icon tiles aligned 1:1 with Home.vue QMT semantic tokens
const getModuleMeta = (
  item: NotificationItem
): { icon: Component; tileClass: string; label: string } => {
  if (item.module === 'procurement') {
    return { icon: ShoppingCart, tileClass: 'notif-tile--procurement', label: 'Procurement' };
  }
  if (item.module === 'hr') {
    return { icon: Users, tileClass: 'notif-tile--hr', label: 'Human Resources' };
  }
  if (item.module === 'pms') {
    return { icon: Gauge, tileClass: 'notif-tile--pms', label: 'Performance Management' };
  }
  return { icon: Box, tileClass: 'notif-tile--inventory', label: 'Inventory' };
};

const filterAndSortNotifications = (
  items: NotificationItem[],
  query: string,
  scope: ScopeFilterKey,
  mod: ModuleFilterKey,
  sortBy: SortOptionKey
): NotificationItem[] => {
  const q = query.trim().toLowerCase();
  const filtered = items.filter((item) => {
    if (scope === 'all' && item.dismissed) return false;
    if (scope === 'approvals' && (item.dismissed || item.approval?.status !== 'pending')) return false;
    if (scope === 'unread' && (item.read || item.dismissed)) return false;
    if (scope === 'pinned' && (!item.pinned || item.dismissed)) return false;
    if (scope === 'dismissed' && !item.dismissed) return false;
    if (mod !== 'all' && item.module !== mod) return false;
    if (!q) return true;
    const modLabel = getModuleMeta(item).label.toLowerCase();
    return (
      item.title.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.module.toLowerCase().includes(q) ||
      modLabel.includes(q)
    );
  });

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    if (sortBy === 'oldest') {
      return b.ageMinutes - a.ageMinutes;
    }
    if (sortBy === 'unread') {
      if (a.read !== b.read) return a.read ? 1 : -1;
      return a.ageMinutes - b.ageMinutes;
    }
    if (sortBy === 'module') {
      const modCmp = getModuleMeta(a).label.localeCompare(getModuleMeta(b).label);
      return modCmp !== 0 ? modCmp : a.ageMinutes - b.ageMinutes;
    }
    if (sortBy === 'title') {
      const titleCmp = a.title.localeCompare(b.title);
      return titleCmp !== 0 ? titleCmp : a.ageMinutes - b.ageMinutes;
    }
    // 'newest' (default)
    return a.ageMinutes - b.ageMinutes;
  });
  return sorted;
};

const countActiveFilters = (scope: ScopeFilterKey, mod: ModuleFilterKey): number =>
  (scope !== 'all' ? 1 : 0) + (mod !== 'all' ? 1 : 0);

const buildFilterMenuItems = (
  scopeRef: Ref<ScopeFilterKey>,
  moduleRef: Ref<ModuleFilterKey>,
  searchRef: Ref<string>
): DropdownMenuItem[] => {
  const hasFilters = countActiveFilters(scopeRef.value, moduleRef.value) > 0;
  const items: DropdownMenuItem[] = [
    { key: 'sec-status', sectionLabel: 'Status' },
    {
      key: 'scope-all',
      label: 'All Active',
      selected: scopeRef.value === 'all',
      onClick: () => {
        scopeRef.value = 'all';
      }
    },
    {
      key: 'scope-approvals',
      label: 'Pending Approvals',
      selected: scopeRef.value === 'approvals',
      onClick: () => {
        scopeRef.value = 'approvals';
      }
    },
    {
      key: 'scope-unread',
      label: 'Unread',
      selected: scopeRef.value === 'unread',
      onClick: () => {
        scopeRef.value = 'unread';
      }
    },
    {
      key: 'scope-pinned',
      label: 'Pinned',
      selected: scopeRef.value === 'pinned',
      onClick: () => {
        scopeRef.value = 'pinned';
      }
    },
    {
      key: 'scope-dismissed',
      label: 'Dismissed',
      selected: scopeRef.value === 'dismissed',
      onClick: () => {
        scopeRef.value = 'dismissed';
      }
    },
    { key: 'div-mod', divider: true },
    { key: 'sec-mod', sectionLabel: 'Module' },
    {
      key: 'mod-all',
      label: 'All Modules',
      selected: moduleRef.value === 'all',
      onClick: () => {
        moduleRef.value = 'all';
      }
    },
    {
      key: 'mod-procurement',
      label: 'Procurement',
      icon: ShoppingCart,
      selected: moduleRef.value === 'procurement',
      onClick: () => {
        moduleRef.value = 'procurement';
      }
    },
    {
      key: 'mod-hr',
      label: 'Human Resources',
      icon: Users,
      selected: moduleRef.value === 'hr',
      onClick: () => {
        moduleRef.value = 'hr';
      }
    },
    {
      key: 'mod-inventory',
      label: 'Inventory',
      icon: Box,
      selected: moduleRef.value === 'inventory',
      onClick: () => {
        moduleRef.value = 'inventory';
      }
    },
    {
      key: 'mod-pms',
      label: 'Performance Management',
      icon: Gauge,
      selected: moduleRef.value === 'pms',
      onClick: () => {
        moduleRef.value = 'pms';
      }
    }
  ];

  if (hasFilters || searchRef.value.trim() !== '') {
    items.push(
      { key: 'div-reset', divider: true },
      {
        key: 'reset-filters',
        label: 'Reset filters',
        icon: RotateCcw,
        onClick: () => {
          scopeRef.value = 'all';
          moduleRef.value = 'all';
          searchRef.value = '';
        }
      }
    );
  }
  return items;
};

const buildSortMenuItems = (sortRef: Ref<SortOptionKey>): DropdownMenuItem[] => [
  { key: 'sec-sort', sectionLabel: 'Sort By' },
  {
    key: 'sort-newest',
    label: 'Newest first',
    selected: sortRef.value === 'newest',
    onClick: () => {
      sortRef.value = 'newest';
    }
  },
  {
    key: 'sort-oldest',
    label: 'Oldest first',
    selected: sortRef.value === 'oldest',
    onClick: () => {
      sortRef.value = 'oldest';
    }
  },
  {
    key: 'sort-unread',
    label: 'Unread first',
    selected: sortRef.value === 'unread',
    onClick: () => {
      sortRef.value = 'unread';
    }
  },
  {
    key: 'sort-module',
    label: 'Module (A–Z)',
    selected: sortRef.value === 'module',
    onClick: () => {
      sortRef.value = 'module';
    }
  },
  {
    key: 'sort-title',
    label: 'Name (A–Z)',
    selected: sortRef.value === 'title',
    onClick: () => {
      sortRef.value = 'title';
    }
  }
];

const popoverFilterCount = computed(() =>
  countActiveFilters(popoverScope.value, popoverModule.value)
);
const drawerFilterCount = computed(() =>
  countActiveFilters(drawerScope.value, drawerModule.value)
);

const popoverFilterMenuItems = computed(() =>
  buildFilterMenuItems(popoverScope, popoverModule, popoverSearch)
);
const popoverSortMenuItems = computed(() => buildSortMenuItems(popoverSort));

const drawerFilterMenuItems = computed(() =>
  buildFilterMenuItems(drawerScope, drawerModule, drawerSearch)
);
const drawerSortMenuItems = computed(() => buildSortMenuItems(drawerSort));

const filteredPopoverItems = computed(() =>
  filterAndSortNotifications(
    allNotifications.value,
    popoverSearch.value,
    popoverScope.value,
    popoverModule.value,
    popoverSort.value
  )
);

const popoverSections = computed<PopoverSection[]>(() => {
  const list = filteredPopoverItems.value;
  if (list.length === 0) return [];

  if (popoverSort.value !== 'newest' || popoverScope.value === 'dismissed') {
    return [{ key: 'flat', items: list }];
  }

  const pinned = list.filter((n) => n.pinned);
  const today = list.filter((n) => !n.pinned && n.group === 'today');
  const yesterday = list.filter((n) => !n.pinned && n.group === 'yesterday');

  const sections: PopoverSection[] = [];
  if (pinned.length > 0) {
    sections.push({ key: 'pinned', label: 'Pinned', isPinnedHeader: true, items: pinned });
  }
  if (today.length > 0) {
    sections.push({ key: 'today', label: 'Today', items: today });
  }
  if (yesterday.length > 0) {
    sections.push({ key: 'yesterday', label: 'Yesterday', items: yesterday });
  }
  return sections;
});

const filteredDrawerItems = computed(() =>
  filterAndSortNotifications(
    allNotifications.value,
    drawerSearch.value,
    drawerScope.value,
    drawerModule.value,
    drawerSort.value
  )
);

const hasPopoverActiveControls = computed(
  () => popoverFilterCount.value > 0 || popoverSearch.value.trim() !== ''
);
const hasDrawerActiveControls = computed(
  () => drawerFilterCount.value > 0 || drawerSearch.value.trim() !== ''
);

const resetPopoverControls = () => {
  popoverScope.value = 'all';
  popoverModule.value = 'all';
  popoverSearch.value = '';
};

const resetDrawerControls = () => {
  drawerScope.value = 'all';
  drawerModule.value = 'all';
  drawerSearch.value = '';
};

const updatePosition = () => {
  const trigger = triggerWrapRef.value;
  if (!trigger) return;
  const rect = trigger.getBoundingClientRect();
  const panelWidth = Math.min(460, window.innerWidth - 24);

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
  cancelReturnNotification();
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
  markReadOrDismiss(item.id);
};

const handlePinItem = (item: NotificationItem) => {
  togglePin(item.id);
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

const pendingApprovalCount = computed(
  () => allNotifications.value.filter((item) => !item.dismissed && item.approval?.status === 'pending').length
);

const openAllNotifications = () => {
  drawerModule.value = popoverModule.value;
  drawerScope.value = popoverScope.value;
  drawerSort.value = popoverSort.value;
  drawerSearch.value = popoverSearch.value;
  close();
  showAllDrawer.value = true;
};

const openApprovalsDrawer = () => {
  drawerModule.value = 'all';
  drawerScope.value = 'approvals';
  drawerSort.value = 'newest';
  drawerSearch.value = '';
  close();
  showAllDrawer.value = true;
};

defineExpose({
  openApprovalsDrawer,
  openAllNotifications,
  pendingApprovalCount,
  unreadCount
});

const handleOutsideClick = (event: MouseEvent) => {
  if (!isOpen.value) return;
  const target = event.target as HTMLElement | null;
  if (!target) return;
  if (triggerWrapRef.value?.contains(target)) return;
  if (panelRef.value?.contains(target)) return;
  if (target.closest?.('.qmt-dropdown-panel')) return;
  close();
};

const handleKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Escape' && isOpen.value) {
    if (document.querySelector('.qmt-dropdown-panel')) return;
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
      <div
        v-if="isOpen"
        class="notif-mobile-backdrop"
        @click="close"
      />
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
              size="md"
              :disabled="unreadCount === 0"
              @click="handleMarkAllRead"
            >
              Mark all as read
              <template #icon-right>
                <CheckCheck :size="16" />
              </template>
            </AppButton>
          </div>

          <!-- Search + Filter + Sort Toolbar -->
          <div class="notif-toolbar">
            <div class="notif-search-wrap">
              <FormInput
                v-model="popoverSearch"
                :icon="Search"
                placeholder="Search notifications..."
              />
            </div>

            <BaseDropdownMenu :items="popoverFilterMenuItems" align="right" min-width="210px">
              <template #trigger="{ toggle: toggleMenu, isOpen: menuOpen }">
                <AppButton
                  variant="secondary-gray"
                  size="md"
                  :active="menuOpen || popoverFilterCount > 0"
                  :badge="popoverFilterCount > 0 ? popoverFilterCount : undefined"
                  badge-color="primary"
                  title="Filter notifications"
                  @click="toggleMenu"
                >
                  <template #icon-left>
                    <Filter :size="15" />
                  </template>
                  Filter
                </AppButton>
              </template>
            </BaseDropdownMenu>

            <BaseDropdownMenu :items="popoverSortMenuItems" align="right" min-width="180px">
              <template #trigger="{ toggle: toggleMenu, isOpen: menuOpen }">
                <AppButton
                  variant="secondary-gray"
                  size="md"
                  :active="menuOpen || popoverSort !== 'newest'"
                  title="Sort notifications"
                  @click="toggleMenu"
                >
                  <template #icon-left>
                    <ArrowUpDown :size="15" />
                  </template>
                  Sort
                </AppButton>
              </template>
            </BaseDropdownMenu>
          </div>

          <!-- Scrollable Feed -->
          <div class="notif-body">
            <template v-for="section in popoverSections" :key="section.key">
              <div v-if="section.label" class="notif-group-header">
                <Pin v-if="section.isPinnedHeader" :size="13" class="notif-group-pin-icon" />
                <span>{{ section.label }}</span>
              </div>
              <div
                v-for="item in section.items"
                :key="item.id"
                class="notif-row"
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

                  <!-- Inline Approval Decision Controls / Decided Status -->
                  <div v-if="item.approval && !item.dismissed" class="notif-approval-block" @click.stop>
                    <div v-if="item.approval.status === 'pending'" class="notif-approval-row">
                      <AppButton
                        variant="secondary-gray"
                        size="xs"
                        custom-class="notif-btn-approve"
                        @click="handleApproveNotification(item)"
                      >
                        <template #icon-left>
                          <Check :size="13" />
                        </template>
                        Approve
                      </AppButton>
                      <AppButton
                        variant="secondary-gray"
                        size="xs"
                        :active="returningNotifId === item.id"
                        @click="returningNotifId === item.id ? cancelReturnNotification() : startReturnNotification(item)"
                      >
                        <template #icon-left>
                          <CornerUpLeft :size="13" />
                        </template>
                        Return
                      </AppButton>
                    </div>

                    <div v-else class="notif-approval-decided">
                      <BaseBadge
                        :color="item.approval.status === 'approved' ? 'success' : 'warning'"
                        size="sm"
                        :dot="true"
                      >
                        {{ item.approval.status === 'approved' ? 'Approved' : 'Returned' }}
                      </BaseBadge>
                      <span v-if="item.approval.decisionNote" class="notif-approval-note">
                        {{ item.approval.decisionNote }}
                      </span>
                    </div>

                    <div v-if="item.approval.status === 'pending' && returningNotifId === item.id" class="notif-return-composer">
                      <FormTextarea
                        v-model="returnNote"
                        label="Return Reason"
                        :required="true"
                        :rows="2"
                        :error="returnError"
                        @update:modelValue="returnError = ''"
                      />
                      <div class="notif-return-actions">
                        <AppButton variant="secondary-gray" size="xs" @click="cancelReturnNotification">
                          Cancel
                        </AppButton>
                        <AppButton variant="primary" size="xs" @click="submitReturnNotification(item)">
                          Submit
                        </AppButton>
                      </div>
                    </div>
                  </div>

                  <div class="notif-row-meta">
                    <template v-if="!section.label">
                      <span>{{ getModuleMeta(item).label }}</span>
                      <span class="notif-meta-sep">·</span>
                    </template>
                    <span>{{ item.timeLabel }}</span>
                    <span v-if="item.pinned && !item.dismissed" class="notif-pin-meta">
                      <Pin :size="12" class="notif-pin-meta-icon" />
                      <span>{{ item.read ? 'Read' : 'Pinned' }}</span>
                    </span>
                  </div>
                </div>
              </div>
            </template>

            <!-- Empty State -->
            <div v-if="filteredPopoverItems.length === 0" class="notif-empty">
              <BellOff :size="22" class="notif-empty-icon" />
              <p class="notif-empty-title">
                {{ hasPopoverActiveControls ? 'No notifications found' : 'All caught up' }}
              </p>
              <p class="notif-empty-desc">
                {{
                  hasPopoverActiveControls
                    ? 'Try adjusting your search or filters.'
                    : 'No active notifications right now.'
                }}
              </p>
              <AppButton
                v-if="hasPopoverActiveControls"
                variant="secondary-gray"
                size="xs"
                class="notif-empty-reset"
                @click="resetPopoverControls"
              >
                Reset filters
              </AppButton>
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
          size="md"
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
        <div class="notif-search-wrap">
          <FormInput
            v-model="drawerSearch"
            :icon="Search"
            placeholder="Search notifications..."
          />
        </div>

        <BaseDropdownMenu :items="drawerFilterMenuItems" align="right" min-width="210px">
          <template #trigger="{ toggle: toggleMenu, isOpen: menuOpen }">
            <AppButton
              variant="secondary-gray"
              size="md"
              :active="menuOpen || drawerFilterCount > 0"
              :badge="drawerFilterCount > 0 ? drawerFilterCount : undefined"
              badge-color="primary"
              title="Filter notifications"
              @click="toggleMenu"
            >
              <template #icon-left>
                <Filter :size="15" />
              </template>
              Filter
            </AppButton>
          </template>
        </BaseDropdownMenu>

        <BaseDropdownMenu :items="drawerSortMenuItems" align="right" min-width="180px">
          <template #trigger="{ toggle: toggleMenu, isOpen: menuOpen }">
            <AppButton
              variant="secondary-gray"
              size="md"
              :active="menuOpen || drawerSort !== 'newest'"
              title="Sort notifications"
              @click="toggleMenu"
            >
              <template #icon-left>
                <ArrowUpDown :size="15" />
              </template>
              Sort
            </AppButton>
          </template>
        </BaseDropdownMenu>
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

            <!-- Inline Approval Decision Controls / Decided Status (Full Drawer) -->
            <div v-if="item.approval && !item.dismissed" class="notif-approval-block" @click.stop>
              <div v-if="item.approval.status === 'pending'" class="notif-approval-row">
                <AppButton
                  variant="secondary-gray"
                  size="xs"
                  @click="handleApproveNotification(item)"
                >
                  <template #icon-left>
                    <Check :size="13" />
                  </template>
                  Approve
                </AppButton>
                <AppButton
                  variant="secondary-gray"
                  size="xs"
                  :active="returningNotifId === item.id"
                  @click="returningNotifId === item.id ? cancelReturnNotification() : startReturnNotification(item)"
                >
                  <template #icon-left>
                    <CornerUpLeft :size="13" />
                  </template>
                  Return
                </AppButton>
              </div>

              <div v-else class="notif-approval-decided">
                <BaseBadge
                  :color="item.approval.status === 'approved' ? 'success' : 'warning'"
                  size="sm"
                  :dot="true"
                >
                  {{ item.approval.status === 'approved' ? 'Approved' : 'Returned' }}
                </BaseBadge>
                <span v-if="item.approval.decisionNote" class="notif-approval-note">
                  {{ item.approval.decisionNote }}
                </span>
              </div>

              <div v-if="item.approval.status === 'pending' && returningNotifId === item.id" class="notif-return-composer">
                <FormTextarea
                  v-model="returnNote"
                  label="Return Reason"
                  :required="true"
                  :rows="2"
                  :error="returnError"
                  @update:modelValue="returnError = ''"
                />
                <div class="notif-return-actions">
                  <AppButton variant="secondary-gray" size="xs" @click="cancelReturnNotification">
                    Cancel
                  </AppButton>
                  <AppButton variant="primary" size="xs" @click="submitReturnNotification(item)">
                    Submit
                  </AppButton>
                </div>
              </div>
            </div>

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
          <p class="notif-empty-desc">Try adjusting your search or filters.</p>
          <AppButton
            v-if="hasDrawerActiveControls"
            variant="secondary-gray"
            size="xs"
            class="notif-empty-reset"
            @click="resetDrawerControls"
          >
            Reset filters
          </AppButton>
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

.notif-mobile-backdrop {
  display: none;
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
  font-family: var(--qmt-font-family-sans);
  box-sizing: border-box;
}

.notif-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--alias-spacing-lg, 12px);
  padding: var(--alias-spacing-2xl, 20px) var(--alias-spacing-xl, 16px) var(--alias-spacing-lg, 12px);
  background: transparent;
}

.notif-title {
  margin: 0;
  font-size: var(--qmt-font-size-xl, 18px);
  font-weight: 600;
  line-height: var(--qmt-line-height-xl, 26px);
  letter-spacing: 0;
  color: var(--alias-color-text-secondary, #404040);
  background: transparent;
}

.notif-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 var(--alias-spacing-xl, 16px) var(--alias-spacing-lg, 12px);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background: transparent;
}

.notif-search-wrap {
  flex: 1;
  min-width: 0;
}

.notif-search-wrap :deep(.form-input) {
  height: 36px;
  background-color: var(--alias-color-background-primary, #fafafa);
}

.notif-search-wrap :deep(.form-input:focus) {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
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
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  line-height: 16px;
  letter-spacing: 0;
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

.notif-tile--pms {
  background-color: var(--alias-color-background-warning-surface, #fffbeb);
  color: var(--alias-color-icon-warning, #e17100);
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
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  line-height: var(--qmt-line-height-sm, 18px);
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
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 400;
  line-height: var(--qmt-line-height-xs, 16px);
  color: var(--alias-color-text-tertiary, #737373);
  background: transparent;
}

.notif-approval-block {
  margin-top: 6px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.notif-approval-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.notif-approval-decided {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.notif-approval-note {
  font-size: var(--qmt-font-size-xs, 11px);
  line-height: 16px;
  color: var(--alias-color-text-tertiary, #737373);
}

.notif-return-composer {
  padding: 8px 10px;
  border-radius: 10px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.notif-return-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
}

.notif-row-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 2px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 400;
  line-height: var(--qmt-line-height-xs, 16px);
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
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.notif-empty-desc {
  margin: 0;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.notif-empty-reset {
  margin-top: 6px;
}

.notif-footer {
  padding: var(--alias-spacing-lg, 12px) var(--alias-spacing-xl, 16px);
  background-color: var(--alias-color-background-primary, #fafafa);
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  display: flex;
  align-items: center;
  justify-content: center;
}

/* Full History Drawer controls */
.drawer-controls {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 14px 24px;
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

@keyframes notifBottomDrawerUp {
  from {
    opacity: 0;
    transform: translateY(28px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@media (max-width: 768px) {
  .notif-mobile-backdrop {
    display: block;
    position: fixed;
    inset: 0;
    background-color: var(--alias-color-background-overlay, rgba(0, 0, 0, 0.42));
    backdrop-filter: blur(2px);
    z-index: 99990;
  }

  .notif-panel {
    top: 44px !important;
    left: 0 !important;
    right: 0 !important;
    bottom: 0 !important;
    width: 100% !important;
    height: calc(100dvh - 44px) !important;
    max-height: calc(100dvh - 44px) !important;
    border-radius: 16px 16px 0 0;
    border-left: none;
    border-right: none;
    border-bottom: none;
    animation: notifBottomDrawerUp 0.24s cubic-bezier(0.16, 1, 0.3, 1);
  }

  .notif-body {
    flex: 1 1 auto;
    min-height: 0;
    max-height: none;
  }

  .notif-footer {
    padding-bottom: calc(12px + env(safe-area-inset-bottom, 0px));
  }

  .drawer-controls {
    flex-wrap: wrap;
    padding: 12px 16px;
  }
}
</style>
