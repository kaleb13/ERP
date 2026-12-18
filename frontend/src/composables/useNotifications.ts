import { computed, ref } from 'vue';
import { purchaseRequisitionsStore } from '../views/procurement/purchaseRequisitionData';

export type NotificationModule = 'procurement' | 'hr' | 'inventory';
export type NotificationGroup = 'today' | 'yesterday';
export type NotificationApprovalKind = 'leave_request' | 'purchase_requisition' | 'employee_movement';
export type NotificationApprovalStatus = 'pending' | 'approved' | 'returned';

export interface NotificationApprovalMeta {
  kind: NotificationApprovalKind;
  referenceCode: string;
  requester?: string;
  status: NotificationApprovalStatus;
  decisionNote?: string;
}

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
  approval?: NotificationApprovalMeta;
}

const notifications = ref<NotificationItem[]>([
  {
    id: 'notif-proc-pr-1',
    module: 'procurement',
    title: 'Purchase Requisition Pending',
    description: 'PR-4145 · Chiller Compressor Service (ETB 145,000) awaiting your approval.',
    timeLabel: '18m ago',
    ageMinutes: 18,
    group: 'today',
    pinned: true,
    read: false,
    dismissed: false,
    route: '/procurement/requisitions/4145',
    approval: {
      kind: 'purchase_requisition',
      referenceCode: 'PR-4145',
      requester: 'Engineering',
      status: 'pending'
    }
  },
  {
    id: 'notif-hr-1',
    module: 'hr',
    title: 'Leave Request Pending',
    description: 'LR-2026-014 · Dawit Bekele requested 3 days of annual leave awaiting review.',
    timeLabel: '42m ago',
    ageMinutes: 42,
    group: 'today',
    pinned: false,
    read: false,
    dismissed: false,
    route: '/hr/leave-requests',
    approval: {
      kind: 'leave_request',
      referenceCode: 'LR-2026-014',
      requester: 'Dawit Bekele',
      status: 'pending'
    }
  },
  {
    id: 'notif-hr-mov-1',
    module: 'hr',
    title: 'Employee Movement Pending',
    description: 'MOV-2026-0003 · Kidst Tesfaye promotion awaiting HR governance sign-off.',
    timeLabel: '1hr ago',
    ageMinutes: 55,
    group: 'today',
    pinned: false,
    read: false,
    dismissed: false,
    route: '/hr/movements',
    approval: {
      kind: 'employee_movement',
      referenceCode: 'MOV-2026-0003',
      requester: 'Kidst Tesfaye',
      status: 'pending'
    }
  },
  {
    id: 'notif-inv-1',
    module: 'inventory',
    title: 'Stock Issued',
    description: '24 units of Laptop 14" Pro were issued from Addis Main Warehouse.',
    timeLabel: '1hr ago',
    ageMinutes: 60,
    group: 'today',
    pinned: false,
    read: true,
    dismissed: false,
    route: '/inventory/stock-summary'
  },
  {
    id: 'notif-proc-1',
    module: 'procurement',
    title: 'Quotation Evaluation Ready',
    description: 'RFQ-2026-2126 met minimum quotes and is ready for scoring.',
    timeLabel: '2hr ago',
    ageMinutes: 120,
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

  const pendingApprovalsCount = computed<number>(
    () =>
      notifications.value.filter(
        (n) => !n.dismissed && n.approval?.status === 'pending'
      ).length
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

  const decideApproval = (
    id: string,
    decision: 'approved' | 'returned',
    note = ''
  ): boolean => {
    const item = notifications.value.find((n) => n.id === id);
    if (!item || !item.approval) return false;
    const trimmed = note.trim();
    if (decision === 'returned' && !trimmed) return false;

    item.approval.status = decision;
    item.approval.decisionNote = trimmed || undefined;
    item.read = true;

    if (item.approval.kind === 'purchase_requisition') {
      const targetPr = purchaseRequisitionsStore.value.find(
        (pr) => pr.requisition_number === item.approval?.referenceCode
      );
      if (targetPr) {
        targetPr.requisition_status_lookup_value_id = decision;
        if (decision === 'approved') {
          targetPr.approved_at = new Date().toISOString().slice(0, 10);
        }
        if (trimmed) {
          targetPr.notes = trimmed;
        }
      }
    }

    return true;
  };

  return {
    allNotifications,
    activeNotifications,
    unreadCount,
    pendingApprovalsCount,
    togglePin,
    markRead,
    markReadOrDismiss,
    restoreNotification,
    markAllAsRead,
    decideApproval
  };
};
