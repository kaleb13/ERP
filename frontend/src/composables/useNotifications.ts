import { computed, ref } from 'vue';

export type NotificationModule = 'procurement' | 'hr' | 'inventory';
export type NotificationGroup = 'today' | 'yesterday';

export interface NotificationItem {
  id: string;
  module: NotificationModule;
  title: string;
  description: string;
  timeLabel: string;
  ageMinutes: number;
  group: NotificationGroup;
  pinned: boolean;
  read: boolean;
  dismissed: boolean;
  route?: string;
}

const notifications = ref<NotificationItem[]>([
  {
    id: 'notif-inv-1',
    module: 'inventory',
    title: 'Stock Issued',
    description: '24 units of Laptop 14" Pro were issued from Addis Main Warehouse.',
    timeLabel: '1hr ago',
    ageMinutes: 60,
    group: 'today',
    pinned: true,
    read: true,
    dismissed: false,
    route: '/inventory/stock-summary'
  },
  {
    id: 'notif-proc-1',
    module: 'procurement',
    title: 'Quotation Evaluation Ready',
    description: 'RFQ-2026-2126 met minimum quotes and is ready for scoring.',
    timeLabel: '1hr ago',
    ageMinutes: 65,
    group: 'today',
    pinned: false,
    read: false,
    dismissed: false,
    route: '/procurement/rfqs/2126'
  },
  {
    id: 'notif-proc-2',
    module: 'procurement',
    title: 'Supplier Portal Alert',
    description: 'Queens Supermarket submitted an updated compliance document.',
    timeLabel: '3hr ago',
    ageMinutes: 180,
    group: 'today',
    pinned: false,
    read: false,
    dismissed: false,
    route: '/procurement/supplier-portal'
  },
  {
    id: 'notif-hr-1',
    module: 'hr',
    title: 'Leave Request Pending',
    description: 'Dawit Bekele requested 3 days of annual leave awaiting review.',
    timeLabel: '5hr ago',
    ageMinutes: 300,
    group: 'today',
    pinned: false,
    read: false,
    dismissed: false,
    route: '/hr/leave-requests'
  },
  {
    id: 'notif-proc-3',
    module: 'procurement',
    title: 'Annual Plan Approved',
    description: 'PP-2026-001 was approved by Finance and is ready for requisitions.',
    timeLabel: 'Yesterday',
    ageMinutes: 1440,
    group: 'yesterday',
    pinned: false,
    read: true,
    dismissed: false,
    route: '/procurement/plans'
  },
  {
    id: 'notif-inv-2',
    module: 'inventory',
    title: 'Low Stock Threshold',
    description: 'A4 Printer Paper dropped below reorder level at Bole Branch Store.',
    timeLabel: 'Yesterday',
    ageMinutes: 1560,
    group: 'yesterday',
    pinned: false,
    read: true,
    dismissed: false,
    route: '/inventory/stock-summary'
  }
]);

export const useNotifications = () => {
  const allNotifications = computed<NotificationItem[]>(() => notifications.value);

  const activeNotifications = computed<NotificationItem[]>(() =>
    notifications.value.filter((n) => !n.dismissed)
  );

  const unreadCount = computed<number>(
    () => notifications.value.filter((n) => !n.read && !n.dismissed).length
  );

  const mutateItem = (
    id: string,
    patch: Partial<Pick<NotificationItem, 'pinned' | 'read' | 'dismissed'>>
  ) => {
    const found = notifications.value.find((n) => n.id === id);
    if (found) Object.assign(found, patch);
  };

  const togglePin = (id: string) => {
    const item = notifications.value.find((n) => n.id === id);
    if (!item) return;
    mutateItem(id, { pinned: !item.pinned, dismissed: false });
  };

  const markRead = (id: string) => {
    mutateItem(id, { read: true });
  };

  /**
   * Matches Figma `1120:10252` Check action:
   * - Pinned unread items become marked Read and remain under PINNED displaying the blue "Pin · Read" indicator.
   * - Unpinned (or already-read pinned) items are marked read and dismissed from the quick popover (restorable in drawer).
   */
  const markReadOrDismiss = (id: string): 'read' | 'dismissed' | null => {
    const item = notifications.value.find((n) => n.id === id);
    if (!item) return null;
    if (item.pinned && !item.read) {
      mutateItem(id, { read: true });
      return 'read';
    }
    mutateItem(id, { read: true, pinned: false, dismissed: true });
    return 'dismissed';
  };

  const restoreNotification = (id: string) => {
    mutateItem(id, { dismissed: false });
  };

  const markAllAsRead = () => {
    notifications.value.forEach((n) => {
      n.read = true;
    });
  };

  return {
    allNotifications,
    activeNotifications,
    unreadCount,
    togglePin,
    markRead,
    markReadOrDismiss,
    restoreNotification,
    markAllAsRead
  };
};
