<script setup lang="ts">
import { ref, watch, onMounted, onUnmounted, computed, nextTick } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import {
  Box, ChevronLeft, ChevronRight, HelpCircle, LayoutDashboard,
  FileText, Home, Settings, LogOut,
  ShoppingBag, ShoppingCart, Building2, Users,
  UserCheck, LayoutGrid, Database, User,
  Sliders, BarChart3, Utensils, GitBranch,
  ShieldCheck, Key, Briefcase, Layers,
  Award, GitPullRequest, PanelLeft, FolderTree,
  Network, GraduationCap, BadgeCheck, ClipboardList,
  Activity, Calendar, Clock, Repeat,
  CalendarRange, ArrowLeftRight, CalendarDays, Umbrella,
  GitCommit, PieChart, Banknote, ListFilter,
  Fingerprint, UserMinus, CheckSquare, Receipt,
  ClipboardCheck, Calculator, Megaphone, LifeBuoy,
  Tag, DollarSign, Check, Lock, Scale, Route, Globe,
  Target, Truck, Ship, GitCompare, Send, AlertCircle, Gauge, X
} from 'lucide-vue-next';
import BaseNavItem from './BaseNavItem.vue';
import haletaLogoUrl from '../assets/haleta-logo.svg';
import { useConfirmModal } from '../composables/useConfirmDelete';
import { useToast } from '../composables/useToast';
import { getModuleTargetRoute } from '../composables/useModuleState';
import { useGuidedTour } from '../composables/useGuidedTour';

interface ERPModuleItem {
  id: string;
  title: string;
  icon: any;
  iconColor: string;
  iconBg: string;
  subscribed: boolean;
  isPlatformConfig?: boolean;
  route: string;
}

const subscribedModulesList: ERPModuleItem[] = [
  {
    id: 'inventory',
    title: 'Inventory',
    icon: Box,
    iconColor: 'var(--alias-color-icon-brand, #0B529C)',
    iconBg: 'var(--alias-color-background-brand-blue-surface, #F1F7FE)',
    subscribed: true,
    route: '/inventory/stock-summary'
  },
  {
    id: 'procurement',
    title: 'Procurement',
    icon: ShoppingCart,
    iconColor: 'var(--alias-color-icon-success, #009966)',
    iconBg: 'var(--alias-color-background-success-surface, #ECFDF5)',
    subscribed: true,
    route: '/procurement/dashboard'
  },
  {
    id: 'hr',
    title: 'Human Resources',
    icon: Users,
    iconColor: 'var(--alias-color-text-accent-primary-default, #8200DB)',
    iconBg: 'var(--alias-color-background-accent-primary-surface-default, #FAF5FF)',
    subscribed: true,
    route: '/hr/employees'
  },
  {
    id: 'pms',
    title: 'Performance Management',
    icon: Gauge,
    iconColor: 'var(--alias-color-icon-warning, #E17100)',
    iconBg: 'var(--alias-color-background-warning-surface, #FFFBEB)',
    subscribed: true,
    route: '/pms/periods'
  }
];

const platformConfigModulesList: ERPModuleItem[] = [
  {
    id: 'company_setup',
    title: 'Company Setup',
    icon: Building2,
    iconColor: 'var(--alias-color-icon-tertiary, #737373)',
    iconBg: 'var(--alias-color-background-hover, #F5F5F5)',
    subscribed: true,
    isPlatformConfig: true,
    route: '/company-setup/entities'
  },
  {
    id: 'sys_config',
    title: 'System Configuration',
    icon: Sliders,
    iconColor: 'var(--alias-color-icon-tertiary, #737373)',
    iconBg: 'var(--alias-color-background-hover, #F5F5F5)',
    subscribed: true,
    isPlatformConfig: true,
    route: '/sys-config'
  },
  {
    id: 'settings',
    title: 'Settings',
    icon: Settings,
    iconColor: 'var(--alias-color-icon-tertiary, #737373)',
    iconBg: 'var(--alias-color-background-hover, #F5F5F5)',
    subscribed: true,
    isPlatformConfig: true,
    route: '/settings'
  }
];

const railPlatformModules = platformConfigModulesList.filter((mod) => mod.id !== 'settings');

interface Props {
  collapsed?: boolean;
  mobileOpen?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  collapsed: false,
  mobileOpen: false
});

const emit = defineEmits<{
  (e: 'update:collapsed', value: boolean): void;
  (e: 'update:mobileOpen', value: boolean): void;
}>();

const closeMobileDrawer = () => {
  if (props.mobileOpen) {
    emit('update:mobileOpen', false);
  }
};

const router = useRouter();
const route = useRoute();
const { toast } = useToast();
const { confirmAction } = useConfirmModal();
const { activeTourId, activeStep, isSkippedHintActive, markSkippedHintSeen } = useGuidedTour();

const MODULES_RAIL_TOUR_ID = 'haleta-modules-rail-update-v1';

const sidebarNavRef = ref<HTMLElement | null>(null);
const railRestoreBtnRef = ref<HTMLButtonElement | null>(null);

// Dropdown & collapsed group popover state
const isDropdownOpen = ref(false);
const isSubmenuOpen = ref(false);
const isModuleRailCollapsed = ref(true);

// Skipped-onboarding persistent hint (blinking red dot + periodic floating "New feature" callout)
const showSkippedModuleHint = computed(
  () => isModuleRailCollapsed.value && isSkippedHintActive(MODULES_RAIL_TOUR_ID)
);
const isFeatureCalloutVisible = ref(false);
const isFeatureHintHovered = ref(false);
const featureCalloutPos = ref({ top: 56, left: 12, arrowLeft: 19 });
let featureCalloutShowTimer: ReturnType<typeof setTimeout> | null = null;
let featureCalloutHideTimer: ReturnType<typeof setTimeout> | null = null;
let featureCalloutRepositionTimer: ReturnType<typeof setTimeout> | null = null;
let featureHoverLeaveTimer: ReturnType<typeof setTimeout> | null = null;

const clearFeatureHintTimers = () => {
  if (featureCalloutShowTimer) {
    clearTimeout(featureCalloutShowTimer);
    featureCalloutShowTimer = null;
  }
  if (featureCalloutHideTimer) {
    clearTimeout(featureCalloutHideTimer);
    featureCalloutHideTimer = null;
  }
  if (featureCalloutRepositionTimer) {
    clearTimeout(featureCalloutRepositionTimer);
    featureCalloutRepositionTimer = null;
  }
};

const clearFeatureHoverLeaveTimer = () => {
  if (featureHoverLeaveTimer) {
    clearTimeout(featureHoverLeaveTimer);
    featureHoverLeaveTimer = null;
  }
};

const updateFeatureCalloutPosition = () => {
  const el = railRestoreBtnRef.value;
  if (!el) return;
  const rect = el.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return;
  const left = Math.max(8, Math.round(rect.left - 2));
  const top = Math.round(rect.bottom + 9);
  const arrowLeft = Math.max(12, Math.round(rect.left + rect.width / 2 - left));
  featureCalloutPos.value = { top, left, arrowLeft };
};

const scheduleFeatureCalloutCycle = (initialDelay = 360) => {
  clearFeatureHintTimers();
  if (!showSkippedModuleHint.value) {
    isFeatureCalloutVisible.value = false;
    return;
  }
  featureCalloutShowTimer = setTimeout(() => {
    if (!showSkippedModuleHint.value) return;
    if (isDropdownOpen.value) {
      scheduleFeatureCalloutCycle(3000);
      return;
    }
    updateFeatureCalloutPosition();
    isFeatureCalloutVisible.value = true;
    featureCalloutHideTimer = setTimeout(() => {
      if (!isFeatureHintHovered.value) {
        isFeatureCalloutVisible.value = false;
        scheduleFeatureCalloutCycle(12000);
      }
    }, 4200);
  }, initialDelay);
};

const handleFeatureHintEnter = () => {
  if (!showSkippedModuleHint.value || isDropdownOpen.value) return;
  clearFeatureHoverLeaveTimer();
  isFeatureHintHovered.value = true;
  clearFeatureHintTimers();
  updateFeatureCalloutPosition();
  isFeatureCalloutVisible.value = true;
};

const handleFeatureHintLeave = () => {
  clearFeatureHoverLeaveTimer();
  featureHoverLeaveTimer = setTimeout(() => {
    isFeatureHintHovered.value = false;
    if (!showSkippedModuleHint.value) {
      isFeatureCalloutVisible.value = false;
      return;
    }
    isFeatureCalloutVisible.value = false;
    scheduleFeatureCalloutCycle(12000);
  }, 160);
};

const dismissSkippedModuleHint = () => {
  clearFeatureHintTimers();
  clearFeatureHoverLeaveTimer();
  isFeatureHintHovered.value = false;
  isFeatureCalloutVisible.value = false;
  if (isSkippedHintActive(MODULES_RAIL_TOUR_ID)) {
    markSkippedHintSeen(MODULES_RAIL_TOUR_ID);
  }
};

watch(
  showSkippedModuleHint,
  (active) => {
    if (active) {
      nextTick(() => {
        updateFeatureCalloutPosition();
        scheduleFeatureCalloutCycle(360);
      });
    } else {
      clearFeatureHintTimers();
      clearFeatureHoverLeaveTimer();
      isFeatureHintHovered.value = false;
      isFeatureCalloutVisible.value = false;
    }
  },
  { immediate: true }
);

watch(isDropdownOpen, (open) => {
  if (open && isFeatureCalloutVisible.value) {
    isFeatureCalloutVisible.value = false;
  }
});

watch(
  [activeTourId, () => activeStep.value?.id],
  ([tourId, stepId]) => {
    if (tourId !== MODULES_RAIL_TOUR_ID) return;
    if (stepId === 'modules-rail-expand') {
      isModuleRailCollapsed.value = true;
    } else if (stepId === 'modules-rail-list' || stepId === 'modules-rail-collapse') {
      isModuleRailCollapsed.value = false;
    }
  },
  { immediate: true }
);
const activeCollapsedGroup = ref<any | null>(null);
const collapsedGroupPos = ref({ top: 0, left: 0 });
let collapsedGroupCloseTimer: ReturnType<typeof setTimeout> | null = null;

const cancelCloseCollapsedGroupMenu = () => {
  if (collapsedGroupCloseTimer) {
    clearTimeout(collapsedGroupCloseTimer);
    collapsedGroupCloseTimer = null;
  }
};

const positionAndOpenCollapsedGroup = (item: any, event: MouseEvent) => {
  cancelCloseCollapsedGroupMenu();
  isDropdownOpen.value = false;
  isSubmenuOpen.value = false;
  const target = event.currentTarget as HTMLElement | null;
  if (target) {
    const rect = target.getBoundingClientRect();
    const estimatedHeight = Math.min(360, 48 + (item.children?.length || 1) * 38);
    const maxTop = Math.max(12, window.innerHeight - estimatedHeight - 12);
    collapsedGroupPos.value = {
      top: Math.min(Math.max(12, rect.top - 4), maxTop),
      left: rect.right + 12
    };
  }
  activeCollapsedGroup.value = item;
};

const scheduleCloseCollapsedGroupMenu = () => {
  cancelCloseCollapsedGroupMenu();
  collapsedGroupCloseTimer = setTimeout(() => {
    activeCollapsedGroup.value = null;
  }, 130);
};

const moduleShortCodes: Record<string, string> = {
  inventory: 'IN',
  procurement: 'PR',
  hr: 'HR',
  pms: 'PM',
  company_setup: 'CS',
  sys_config: 'SC',
  settings: 'ST'
};

const activeModuleShortCode = computed(
  () => moduleShortCodes[activeModule.value.id] || activeModule.value.name.slice(0, 2).toUpperCase()
);

const toggleModuleRail = () => {
  const wasCollapsed = isModuleRailCollapsed.value;
  if (wasCollapsed) {
    dismissSkippedModuleHint();
  }
  isModuleRailCollapsed.value = !isModuleRailCollapsed.value;
};

const handleFeatureCalloutClick = () => {
  dismissSkippedModuleHint();
  isModuleRailCollapsed.value = false;
};

const closeCollapsedGroupMenu = () => {
  cancelCloseCollapsedGroupMenu();
  activeCollapsedGroup.value = null;
};

const openCollapsedGroupMenu = (item: any, event: MouseEvent) => {
  positionAndOpenCollapsedGroup(item, event);
};

const toggleCollapsedGroupMenu = (item: any, event: MouseEvent) => {
  cancelCloseCollapsedGroupMenu();
  isDropdownOpen.value = false;
  isSubmenuOpen.value = false;
  if (activeCollapsedGroup.value?.label === item.label) {
    activeCollapsedGroup.value = null;
    return;
  }
  positionAndOpenCollapsedGroup(item, event);
};

// Collapsible group state (HR groups default open; Procurement groups auto-expand on active route)
const expandedGroups = ref<Record<string, boolean>>({
  'Employees': true,
  'Attendance': true,
  'Leave': true,
  'Planning & Demand': false,
  'Sourcing & Tenders': false,
  'Orders & Contracts': false,
  'Receiving & Logistics': false,
  'Invoicing & AP': false,
  'Supplier Lifecycle': false,
  'Supplier Performance': false,
  'Foundation & Rules': false,
  'Controls & Approvals': false
});

const isGroupExpanded = (item: any) => {
  return expandedGroups.value[item.label] !== false; // defaults to true if unlisted
};

const toggleGroupExpanded = (label: string) => {
  if (expandedGroups.value[label] === undefined) {
    expandedGroups.value[label] = false;
  } else {
    expandedGroups.value[label] = !expandedGroups.value[label];
  }
};

const toggleDropdown = (e: Event) => {
  e.stopPropagation();
  closeCollapsedGroupMenu();
  isDropdownOpen.value = !isDropdownOpen.value;
  isSubmenuOpen.value = false;
};

const closeDropdown = () => {
  isDropdownOpen.value = false;
  isSubmenuOpen.value = false;
  closeCollapsedGroupMenu();
};

const toggleSubmenu = (e: Event) => {
  e.stopPropagation();
  isSubmenuOpen.value = !isSubmenuOpen.value;
};

const openSubmenu = () => {
  isSubmenuOpen.value = true;
};

const closeSubmenu = () => {
  isSubmenuOpen.value = false;
};

const navigateToModule = (moduleId: string, defaultRoute: string) => {
  closeDropdown();
  if (activeModule.value.id === moduleId && route.path !== '/') {
    return;
  }
  router.push(getModuleTargetRoute(moduleId, defaultRoute));
};

const handleLogout = async () => {
  closeDropdown();
  const ok = await confirmAction({
    tone: 'error',
    title: 'Confirm logout?',
    entityType: 'Active Session',
    entityName: 'Marta Tadesse (martatadesse@haleta.com)',
    message: 'You will be signed out of Haleta ERP on this browser. Please make sure your changes are saved.',
    confirmLabel: 'Logout'
  });
  if (!ok) return;
  toast.success('Successfully logged out of Haleta ERP.');
  router.push('/');
};

const handleScroll = (e: Event) => {
  const target = e.target as HTMLElement;
  sessionStorage.setItem('erp_sidebar_scroll', target.scrollTop.toString());
};

// Define icons map for lucide-vue-next
const iconsMap: Record<string, any> = {
  Box,
  ShoppingBag,
  ShoppingCart,
  Building2,
  LayoutDashboard,
  LayoutGrid,
  PanelLeft,
  Users,
  UserCheck,
  Database,
  User,
  Sliders,
  FileText,
  BarChart3,
  Utensils,
  GitBranch,
  ShieldCheck,
  Key,
  Briefcase,
  Layers,
  Award,
  GitPullRequest,
  FolderTree,
  Network,
  GraduationCap,
  BadgeCheck,
  ClipboardList,
  Activity,
  Calendar,
  Clock,
  Repeat,
  CalendarRange,
  ArrowLeftRight,
  CalendarDays,
  Umbrella,
  GitCommit,
  PieChart,
  Banknote,
  ListFilter,
  Fingerprint,
  UserMinus,
  ClipboardCheck,
  Calculator,
  Receipt,
  CheckSquare,
  Settings,
  Megaphone,
  LifeBuoy,
  Scale,
  Route,
  Globe,
  Target,
  Gauge,
  Lock,
  Truck,
  Ship,
  GitCompare,
  Send,
  AlertCircle
};

// Active link matching helper (prefers most specific route when sibling paths share a prefix)
const allActiveMenuPaths = computed<string[]>(() => {
  const paths: string[] = [];
  for (const item of activeModule.value.menu as any[]) {
    if (item.to) paths.push(item.to);
    if (Array.isArray(item.children)) {
      for (const child of item.children) {
        if (child.to) paths.push(child.to);
      }
    }
  }
  return paths;
});

const isChildActive = (to?: string) => {
  if (!to) return false;
  if (to.includes('?')) {
    const [pathPart, queryPart] = to.split('?');
    const params = new URLSearchParams(queryPart);
    if (route.path === pathPart) {
      for (const [key, val] of params.entries()) {
        if (route.query[key] !== val) return false;
      }
      return true;
    }
    return false;
  }
  if (route.path === to) return true;
  if (route.path.startsWith(`${to}/`)) {
    const hasMoreSpecificMatch = allActiveMenuPaths.value.some(
      (other) =>
        other !== to &&
        other.length > to.length &&
        (route.path === other || route.path.startsWith(`${other}/`))
    );
    return !hasMoreSpecificMatch;
  }
  return false;
};

const getActiveChildIndex = (item: any): number => {
  if (!Array.isArray(item.children)) return -1;
  return item.children.findIndex((child: any) => isChildActive(child.to));
};

const isGroupActive = (item: any) => {
  return getActiveChildIndex(item) !== -1;
};

// Compute current active module
const activeModule = computed(() => {
  const path = route.path;
  if (path.startsWith('/company-setup')) {
    return {
      id: 'company_setup',
      name: 'Company Setup',
      icon: 'Building2',
      iconColor: 'var(--alias-color-icon-tertiary, #737373)',
      iconBg: 'var(--alias-color-background-hover, #F5F5F5)',
      menu: [
        { isHeader: true, label: 'Setup' },
        { to: '/company-setup/entity-types', label: 'Entity Types', icon: 'LayoutGrid' },
        { to: '/company-setup/entities', label: 'Entities', icon: 'Building2' }
      ]
    };
  } else if (path.startsWith('/procurement')) {
    return {
      id: 'procurement',
      name: 'Procurement',
      icon: 'ShoppingCart',
      iconColor: 'var(--alias-color-icon-success, #009966)',
      iconBg: 'var(--alias-color-background-success-surface, #ECFDF5)',
      menu: [
        { to: '/procurement/dashboard', label: 'Dashboard', icon: 'LayoutDashboard' },
        { isHeader: true, label: 'Source to Award' },
        {
          isGroup: true,
          label: 'Planning & Demand',
          icon: 'ClipboardList',
          children: [
            { to: '/procurement/plans', label: 'Procurement Plans', icon: 'ClipboardList' },
            { to: '/procurement/requisitions', label: 'Purchase Requisitions', icon: 'FileText' },
            { to: '/procurement/demand-consolidation', label: 'Demand Consolidation', icon: 'Layers' },
            { to: '/procurement/policy-exceptions', label: 'Policy Exceptions', icon: 'ShieldCheck' }
          ]
        },
        {
          isGroup: true,
          label: 'Sourcing & Tenders',
          icon: 'Megaphone',
          children: [
            { to: '/procurement/rfqs', label: 'RFQs & Tenders', icon: 'Megaphone' },
            { to: '/procurement/quotations', label: 'Supplier Quotations', icon: 'Receipt' },
            { to: '/procurement/evaluation-criteria', label: 'Evaluation Criteria', icon: 'ClipboardCheck' },
            { to: '/procurement/awards', label: 'Award Recommendations', icon: 'Award' }
          ]
        },
        { isHeader: true, label: 'Procure to Pay' },
        {
          isGroup: true,
          label: 'Orders & Contracts',
          icon: 'ShoppingCart',
          children: [
            { to: '/procurement/orders', label: 'Purchase Orders', icon: 'ShoppingCart' },
            { to: '/procurement/agreements', label: 'Framework Agreements', icon: 'FileText' },
            { to: '/procurement/contracts', label: 'Procurement Contracts', icon: 'FileText' },
            { to: '/procurement/guarantees', label: 'Supplier Guarantees', icon: 'ShieldCheck' },
            { to: '/procurement/claims', label: 'Supplier Claims', icon: 'AlertCircle' }
          ]
        },
        {
          isGroup: true,
          label: 'Receiving & Logistics',
          icon: 'Truck',
          children: [
            { to: '/procurement/import-shipments', label: 'Import Shipments', icon: 'Ship' },
            { to: '/procurement/delivery-notices', label: 'Delivery Notices', icon: 'Truck' },
            { to: '/procurement/receipts', label: 'Goods Receipts', icon: 'Receipt' },
            { to: '/procurement/inspections', label: 'Quality Inspections', icon: 'ShieldCheck' },
            { to: '/procurement/service-acceptances', label: 'Service Acceptances', icon: 'BadgeCheck' },
            { to: '/procurement/returns', label: 'Supplier Returns', icon: 'ArrowLeftRight' }
          ]
        },
        {
          isGroup: true,
          label: 'Invoicing & AP',
          icon: 'Receipt',
          children: [
            { to: '/procurement/invoices', label: 'Supplier Invoices', icon: 'Receipt' },
            { to: '/procurement/invoice-matches', label: 'Invoice Matches', icon: 'GitCompare' },
            { to: '/procurement/ap-handovers', label: 'AP Handovers', icon: 'Send' }
          ]
        },
        { isHeader: true, label: 'Suppliers' },
        {
          isGroup: true,
          label: 'Supplier Lifecycle',
          icon: 'Briefcase',
          children: [
            { to: '/procurement/suppliers', label: 'Supplier Hub', icon: 'Briefcase' },
            { to: '/procurement/supplier-registrations', label: 'Supplier Registrations', icon: 'UserCheck' },
            { to: '/procurement/supplier-portal', label: 'Supplier Portal', icon: 'Globe' }
          ]
        },
        {
          isGroup: true,
          label: 'Supplier Performance',
          icon: 'Award',
          children: [
            { to: '/procurement/scorecards', label: 'Supplier Scorecards', icon: 'Award' },
            { to: '/procurement/improvement-actions', label: 'Improvement Actions', icon: 'ClipboardCheck' },
            { to: '/procurement/performance-setup', label: 'Performance Setup', icon: 'Sliders' }
          ]
        },
        { isHeader: true, label: 'Governance' },
        {
          isGroup: true,
          label: 'Foundation & Rules',
          icon: 'Sliders',
          children: [
            { to: '/procurement/categories', label: 'Procurement Categories', icon: 'FolderTree' },
            { to: '/procurement/units', label: 'Procurement Units', icon: 'Building2' },
            { to: '/procurement/methods', label: 'Purchase Methods', icon: 'Scale' },
            { to: '/procurement/tolerances', label: 'Receipt & Matching Rules', icon: 'Sliders' }
          ]
        },
        {
          isGroup: true,
          label: 'Controls & Approvals',
          icon: 'ShieldCheck',
          children: [
            { to: '/procurement/routing-rules', label: 'Approval & Assignment Rules', icon: 'GitPullRequest' },
            { to: '/procurement/committee-mandates', label: 'Committee Mandates', icon: 'Users' },
            { to: '/procurement/period-locks', label: 'Procurement Period Locks', icon: 'Lock' }
          ]
        }
      ]
    };
  } else if (path.startsWith('/pms')) {
    return {
      id: 'pms',
      name: 'Performance Management',
      icon: 'Gauge',
      iconColor: 'var(--alias-color-icon-warning, #E17100)',
      iconBg: 'var(--alias-color-background-warning-surface, #FFFBEB)',
      menu: [
        { isHeader: true, label: 'Planning' },
        { to: '/pms/periods', label: 'Performance Periods', icon: 'CalendarRange' },
        { to: '/pms/scorecards', label: 'Scorecards', icon: 'Target' },
        { to: '/pms/agreements', label: 'Performance Agreements', icon: 'FileText' },
        { isHeader: true, label: 'Execution' },
        { to: '/pms/action-plans', label: 'Action Plans', icon: 'ClipboardList' },
        { to: '/pms/measure-actuals', label: 'Measure Actuals', icon: 'Activity' },
        { to: '/pms/progress-reports', label: 'Progress Reports', icon: 'BarChart3' },
        { isHeader: true, label: 'Monitoring' },
        { to: '/pms/reviews', label: 'Performance Reviews', icon: 'ClipboardCheck' },
        { to: '/pms/monthly-results', label: 'Monthly Results', icon: 'PieChart' },
        { to: '/pms/feedback', label: 'Performance Feedback', icon: 'Megaphone' },
        { isHeader: true, label: 'Setup' },
        { to: '/pms/teams', label: 'Performance Teams', icon: 'Users' },
        { to: '/pms/stakeholder-groups', label: 'Stakeholder Groups', icon: 'Globe' },
        { to: '/pms/monitoring-setup', label: 'Monitoring Setup', icon: 'Sliders' }
      ]
    };
  } else if (path.startsWith('/hr')) {
    return {
      id: 'hr',
      name: 'Human Resources',
      icon: 'Users',
      iconColor: 'var(--alias-color-text-accent-primary-default, #8200DB)',
      iconBg: 'var(--alias-color-background-accent-primary-surface-default, #FAF5FF)',
      menu: [
        { isHeader: true, label: 'People' },
        {
          isGroup: true,
          label: 'Employees',
          icon: 'Users',
          children: [
            { to: '/hr/employees', label: 'Employee Directory', icon: 'UserCheck' },
            { to: '/hr/movements', label: 'Employee Movement', icon: 'ArrowLeftRight' }
          ]
        },
        { isHeader: true, label: 'Organization' },
        { to: '/hr/org-structures', label: 'Org Structures', icon: 'Network' },
        { isHeader: true, label: 'Time & Shifts' },
        { to: '/hr/calendar', label: 'Calendar', icon: 'CalendarDays' },
        { to: '/hr/shift-patterns', label: 'Shift Patterns', icon: 'Repeat' },
        { to: '/hr/attendance', label: 'Daily Attendance', icon: 'Clock' },
        { to: '/hr/shift-swaps', label: 'Shift Swaps', icon: 'ArrowLeftRight' },
        { isHeader: true, label: 'Leave' },
        {
          isGroup: true,
          label: 'Leave',
          icon: 'Calendar',
          children: [
            { to: '/hr/leave-requests', label: 'Leave Requests', icon: 'FileText' },
            { to: '/hr/leave-allocations', label: 'Leave Allocations', icon: 'Layers' },
            { to: '/hr/leave-balances', label: 'Leave Balances', icon: 'Scale' },
            { to: '/hr/leave-encashments', label: 'Leave Encashments', icon: 'Receipt' },
            { to: '/hr/leave-policies', label: 'Leave Policies', icon: 'ShieldCheck' },
            { to: '/hr/leave-types', label: 'Leave Types', icon: 'ListFilter' }
          ]
        }
      ]
    };
  } else {
    // Inventory module (default)
    return {
      id: 'inventory',
      name: 'Inventory',
      icon: 'Box',
      iconColor: 'var(--alias-color-icon-brand, #0B529C)',
      iconBg: 'var(--alias-color-background-brand-blue-surface, #F1F7FE)',
      menu: [
        { isHeader: true, label: 'Stock' },
        { to: '/inventory/stock-summary', label: 'Stock Summary', icon: 'LayoutGrid' }
      ]
    };
  }
});

// Auto-expand the collapsible group that owns the active route (e.g. deep links, Global Search, cross-module links)
watch(
  () => route.path,
  () => {
    closeDropdown();
    closeMobileDrawer();
    for (const item of activeModule.value.menu as any[]) {
      if (item.isGroup && isGroupActive(item)) {
        expandedGroups.value[item.label] = true;
      }
    }
  },
  { immediate: true }
);

watch(
  () => props.collapsed,
  () => {
    closeCollapsedGroupMenu();
    if (showSkippedModuleHint.value) {
      nextTick(() => {
        updateFeatureCalloutPosition();
        if (featureCalloutRepositionTimer) clearTimeout(featureCalloutRepositionTimer);
        featureCalloutRepositionTimer = setTimeout(() => {
          updateFeatureCalloutPosition();
        }, 260);
      });
    }
  }
);

const handleWindowResize = () => {
  if (showSkippedModuleHint.value) {
    updateFeatureCalloutPosition();
  }
};

const handleKeydown = (e: KeyboardEvent) => {
  if (e.key === 'Escape') {
    closeDropdown();
    closeMobileDrawer();
  }
};

onMounted(() => {
  window.addEventListener('click', closeDropdown);
  window.addEventListener('keydown', handleKeydown);
  window.addEventListener('resize', handleWindowResize);

  if (showSkippedModuleHint.value) {
    nextTick(() => updateFeatureCalloutPosition());
  }

  if (sidebarNavRef.value) {
    const savedScroll = sessionStorage.getItem('erp_sidebar_scroll');
    if (savedScroll) {
      setTimeout(() => {
        if (sidebarNavRef.value) sidebarNavRef.value.scrollTop = parseInt(savedScroll, 10);
      }, 10);
    }
    sidebarNavRef.value.addEventListener('scroll', handleScroll);
  }
});

onUnmounted(() => {
  window.removeEventListener('click', closeDropdown);
  window.removeEventListener('keydown', handleKeydown);
  window.removeEventListener('resize', handleWindowResize);
  cancelCloseCollapsedGroupMenu();
  clearFeatureHintTimers();
  clearFeatureHoverLeaveTimer();
  if (sidebarNavRef.value) {
    sidebarNavRef.value.removeEventListener('scroll', handleScroll);
  }
});
</script>

<template>
  <Teleport to="body">
    <Transition name="mobile-backdrop-fade">
      <div
        v-if="props.mobileOpen"
        class="mobile-sidebar-backdrop"
        aria-hidden="true"
        @click="closeMobileDrawer"
      />
    </Transition>
  </Teleport>

  <aside
    :class="[
      'app-sidebar',
      {
        'is-panel-collapsed': props.collapsed,
        'is-rail-collapsed': isModuleRailCollapsed,
        'is-mobile-open': props.mobileOpen
      }
    ]"
  >
    <!-- Left Module & Utility Rail -->
    <div v-show="!isModuleRailCollapsed" class="sidebar-rail" aria-label="Module switcher">
      <div class="sidebar-rail-header">
        <BaseNavItem
          type="collapsed"
          :icon="ChevronLeft"
          label="Hide modules bar"
          data-tour="modules-rail-collapse"
          custom-class="rail-collapse-btn"
          @click.stop="toggleModuleRail"
        />
      </div>

      <div class="sidebar-rail-scroll">
        <div class="sidebar-rail-modules-group" data-tour="modules-rail-list">
          <BaseNavItem
            v-for="mod in subscribedModulesList"
            :key="mod.id"
            type="collapsed"
            :icon="mod.icon"
            :label="mod.title"
            :tile-bg="mod.iconBg"
            :tile-color="mod.iconColor"
            :active="activeModule.id === mod.id"
            :style="{ '--rail-tile-outline': mod.iconColor }"
            custom-class="rail-module-btn"
            @click="navigateToModule(mod.id, mod.route)"
          />

          <div class="sidebar-rail-divider" />

          <BaseNavItem
            v-for="mod in railPlatformModules"
            :key="mod.id"
            type="collapsed"
            :icon="mod.icon"
            :label="mod.title"
            :active="activeModule.id === mod.id"
            custom-class="rail-utility-btn"
            @click="navigateToModule(mod.id, mod.route)"
          />
        </div>
      </div>

      <div class="sidebar-rail-bottom">
        <BaseNavItem
          type="collapsed"
          :to="getModuleTargetRoute('settings', '/settings')"
          :icon="Settings"
          label="Settings"
          :active="isChildActive('/settings')"
          custom-class="rail-utility-btn"
        />
        <BaseNavItem
          type="collapsed"
          :to="getModuleTargetRoute('help', '/help')"
          :icon="HelpCircle"
          label="Help"
          :active="isChildActive('/help')"
          custom-class="rail-utility-btn"
        />
      </div>
    </div>

    <!-- Right Contextual Module Navigation Panel -->
    <div class="sidebar-panel">
      <!-- Sidebar Header Frame (Module Name only when rail is open; Expand arrow + Module Name when rail is collapsed) -->
      <div class="sidebar-header-wrapper">
        <div class="sidebar-header-relative w-full">
          <div class="sidebar-header-row">
            <button
              v-if="isModuleRailCollapsed"
              ref="railRestoreBtnRef"
              type="button"
              class="rail-restore-btn"
              data-tour="modules-rail-expand"
              :title="`Show modules bar (${activeModule.name})`"
              aria-label="Show modules bar"
              @mouseenter="handleFeatureHintEnter"
              @mouseleave="handleFeatureHintLeave"
              @click.stop="toggleModuleRail"
            >
              <span
                class="rail-restore-module-tile"
                :style="{ backgroundColor: activeModule.iconBg, color: activeModule.iconColor }"
              >
                <component :is="iconsMap[activeModule.icon] || Box" :size="15" />
              </span>
              <span class="rail-restore-arrow-tile">
                <ChevronRight :size="14" />
              </span>
              <span
                v-if="showSkippedModuleHint"
                class="rail-feature-dot"
                aria-hidden="true"
              />
            </button>

            <BaseNavItem
              v-if="!props.collapsed"
              type="mega"
              :label="activeModule.name"
              :show-icon="false"
              :show-chevron="true"
              :expanded="isDropdownOpen"
              custom-class="module-title-trigger"
              @click="toggleDropdown"
            />
            <button
              v-else-if="!isModuleRailCollapsed"
              type="button"
              class="collapsed-module-code-btn"
              :class="{ 'is-expanded': isDropdownOpen }"
              :title="activeModule.name"
              :aria-label="`${activeModule.name} menu`"
              @click="toggleDropdown"
            >
              <span>{{ activeModuleShortCode }}</span>
            </button>

            <button
              type="button"
              class="mobile-sidebar-close-btn"
              title="Close menu"
              aria-label="Close navigation menu"
              @click.stop="closeMobileDrawer"
            >
              <X :size="16" :stroke-width="1.75" />
            </button>
          </div>

          <!-- DROPDOWN PORTAL MENU (Using QMT NavItemBase components) -->
          <div 
            v-if="isDropdownOpen" 
            :class="['brand-dropdown-menu', { 'collapsed-dropdown': props.collapsed }]" 
            @click.stop
            @mouseleave="closeSubmenu"
          >
            <!-- Home -->
            <BaseNavItem
              type="sidebar"
              to="/"
              label="Home"
              :icon="Home"
              @click="closeDropdown"
            />

            <!-- Modules with Arrow (Triggers Submenu) -->
            <div 
              class="dropdown-item-wrapper has-submenu" 
              :class="{ 'submenu-active': isSubmenuOpen }"
              @mouseenter="openSubmenu"
              @click="toggleSubmenu"
            >
              <BaseNavItem
                type="sidebar"
                label="Modules"
                :icon="Box"
                :show-chevron="true"
                :chevron="ChevronRight"
              />

              <!-- SUBMENU (subscribed modules only + platform configuration below) -->
              <div v-if="isSubmenuOpen" class="brand-submenu-menu" @click.stop>
                <div 
                  v-for="mod in subscribedModulesList" 
                  :key="mod.id"
                  class="submenu-module-card"
                  :class="{ 'is-active': activeModule.id === mod.id }"
                  :title="mod.title"
                  @click="navigateToModule(mod.id, mod.route)"
                >
                  <div class="submenu-module-tile" :style="{ backgroundColor: mod.iconBg }">
                    <component 
                      :is="mod.icon" 
                      :size="13" 
                      :style="{ color: mod.iconColor }" 
                    />
                  </div>
                  <div class="submenu-module-body">
                    <span class="submenu-module-name">{{ mod.title }}</span>
                  </div>
                  <Check v-if="activeModule.id === mod.id" :size="14" class="submenu-module-check" />
                </div>

                <div class="dropdown-divider"></div>

                <div 
                  v-for="mod in platformConfigModulesList" 
                  :key="mod.id"
                  class="submenu-module-card"
                  :class="{ 'is-active': activeModule.id === mod.id }"
                  :title="mod.title"
                  @click="navigateToModule(mod.id, mod.route)"
                >
                  <div class="submenu-module-tile" :style="{ backgroundColor: mod.iconBg }">
                    <component 
                      :is="mod.icon" 
                      :size="13" 
                      :style="{ color: mod.iconColor }" 
                    />
                  </div>
                  <div class="submenu-module-body">
                    <span class="submenu-module-name">{{ mod.title }}</span>
                  </div>
                  <Check v-if="activeModule.id === mod.id" :size="14" class="submenu-module-check" />
                </div>
              </div>
            </div>

            <!-- Settings -->
            <BaseNavItem
              type="sidebar"
              to="/settings"
              label="Settings"
              :icon="Settings"
              @click="closeDropdown"
            />

            <!-- Help -->
            <BaseNavItem
              type="sidebar"
              to="/help"
              label="Help"
              :icon="HelpCircle"
              @click="closeDropdown"
            />

            <!-- Divider -->
            <div class="dropdown-divider"></div>

            <!-- Logout -->
            <BaseNavItem
              type="sidebar"
              label="Logout"
              :icon="LogOut"
              custom-class="logout-nav-item"
              @click="handleLogout"
            />
          </div>
        </div>
      </div>

      <!-- Main Navigation List (Figma QMT Node 3345:24551 Type=Sidebar & Sub item) -->
      <nav class="sidebar-nav" ref="sidebarNavRef">
        <ul class="sidebar-nav-list">
          <li v-for="(item, idx) in activeModule.menu" :key="item.isHeader ? `hdr-${item.label}` : item.to || `grp-${item.label}`">
            <!-- SECTION HEADER TITLE -->
            <template v-if="item.isHeader">
              <div v-if="!props.collapsed" :class="['nav-section-title', idx > 0 ? 'mt-5' : '']">
                {{ item.label }}
              </div>
              <div
                v-else-if="idx > 0"
                class="collapsed-section-divider"
                :title="item.label"
              />
            </template>

            <!-- REGULAR MENU ITEMS -->
            <template v-else>
              <!-- COLLAPSED SIDEBAR (Groups as single icon + popover menu modal on click) -->
              <template v-if="props.collapsed">
                <BaseNavItem
                  v-if="item.isGroup && item.children && item.children.length > 0"
                  type="collapsed"
                  :icon="iconsMap[item.icon] || Database"
                  :label="item.label"
                  :active="isGroupActive(item) || activeCollapsedGroup?.label === item.label"
                  :expanded="activeCollapsedGroup?.label === item.label"
                  @mouseenter="openCollapsedGroupMenu(item, $event)"
                  @mouseleave="scheduleCloseCollapsedGroupMenu"
                  @click.stop="toggleCollapsedGroupMenu(item, $event)"
                />
                <BaseNavItem
                  v-else-if="!item.isGroup"
                  type="collapsed"
                  :to="item.to"
                  :icon="iconsMap[item.icon] || LayoutDashboard"
                  :label="item.label"
                  :active="isChildActive(item.to)"
                />
              </template>

              <!-- EXPANDED SIDEBAR (QMT NavItemBase rows) -->
              <template v-else>
                <!-- Simple Link Item (Type=Sidebar) -->
                <BaseNavItem
                  v-if="!item.isGroup"
                  type="sidebar"
                  :to="item.to"
                  :icon="iconsMap[item.icon] || LayoutDashboard"
                  :label="item.label"
                  :active="isChildActive(item.to)"
                />

                <!-- Collapsible Group Item (parent highlights ONLY when collapsed & a child is active) -->
                <div v-else class="nav-group" :class="{ 'is-expanded': isGroupExpanded(item) }">
                  <BaseNavItem
                    type="sidebar"
                    :icon="iconsMap[item.icon] || Database"
                    :label="item.label"
                    :show-chevron="true"
                    :expanded="isGroupExpanded(item)"
                    :active="isGroupActive(item) && !isGroupExpanded(item)"
                    @click="toggleGroupExpanded(item.label)"
                  />
                  <!-- Sub Items with Tree-Branch Connector & Active Junction Dot -->
                  <ul v-show="isGroupExpanded(item)" class="nav-group-children">
                    <li
                      v-for="(child, cIdx) in item.children"
                      :key="child.to"
                      class="nav-branch-row"
                      :class="{
                        'is-first': cIdx === 0,
                        'is-last': cIdx === item.children.length - 1,
                        'is-active': getActiveChildIndex(item) === cIdx,
                        'is-before-active': getActiveChildIndex(item) > cIdx
                      }"
                    >
                      <svg
                        v-if="getActiveChildIndex(item) === cIdx"
                        class="nav-branch-dot"
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                      >
                        <circle cx="12" cy="12" r="10.5" fill="currentColor" />
                      </svg>
                      <BaseNavItem
                        type="sub-item"
                        :to="child.to"
                        :icon="iconsMap[child.icon] || Users"
                        :label="child.label"
                        :title="child.label"
                        :active="isChildActive(child.to)"
                        custom-class="nav-branch-item"
                      />
                    </li>
                  </ul>
                </div>
              </template>
            </template>
          </li>
        </ul>
      </nav>

      <!-- Sidebar Footer Brand Card -->
      <div class="sidebar-brand-footer">
        <div
          :class="['sidebar-brand-card', { 'is-compact': props.collapsed }]"
          :title="props.collapsed ? 'Haleta Systems' : undefined"
        >
          <router-link to="/" class="sidebar-brand-logo-wrap" aria-label="Haleta Systems Home">
            <img :src="haletaLogoUrl" alt="Haleta Systems" class="sidebar-brand-logo" />
          </router-link>
          <div v-if="!props.collapsed" class="sidebar-brand-text">
            <router-link to="/" class="sidebar-brand-name">Haleta Systems</router-link>
            <span class="sidebar-brand-sub">
              Powered by
              <a
                href="https://qelemmeda.com"
                target="_blank"
                rel="noopener noreferrer"
                class="sidebar-brand-accent"
              >Qelem Meda</a>
            </span>
          </div>
        </div>
      </div>
    </div>

    <!-- Collapsed Group Popover Menu Modal -->
    <Teleport to="body">
      <div
        v-if="props.collapsed && activeCollapsedGroup"
        class="collapsed-group-popover"
        :style="{
          top: `${collapsedGroupPos.top}px`,
          left: `${collapsedGroupPos.left}px`
        }"
        @mouseenter="cancelCloseCollapsedGroupMenu"
        @mouseleave="scheduleCloseCollapsedGroupMenu"
        @click.stop
      >
        <div class="collapsed-group-popover-title">{{ activeCollapsedGroup.label }}</div>
        <div class="collapsed-group-popover-list">
          <BaseNavItem
            v-for="child in activeCollapsedGroup.children"
            :key="child.to"
            type="sidebar"
            :to="child.to"
            :icon="iconsMap[child.icon] || Users"
            :label="child.label"
            :active="isChildActive(child.to)"
            @click="closeCollapsedGroupMenu"
          />
        </div>
      </div>
    </Teleport>

    <!-- Skipped-onboarding floating "New feature" callout pointing to the collapsed modules icon -->
    <Teleport to="body">
      <Transition name="rail-feature-callout-fade">
        <button
          v-if="showSkippedModuleHint && isFeatureCalloutVisible"
          type="button"
          class="rail-feature-callout"
          :style="{
            top: `${featureCalloutPos.top}px`,
            left: `${featureCalloutPos.left}px`,
            '--callout-arrow-left': `${featureCalloutPos.arrowLeft}px`
          }"
          aria-label="New feature: open modules sidebar"
          @mouseenter="handleFeatureHintEnter"
          @mouseleave="handleFeatureHintLeave"
          @click.stop="handleFeatureCalloutClick"
        >
          <span class="rail-feature-callout-arrow" aria-hidden="true" />
          <span class="rail-feature-callout-dot" aria-hidden="true" />
          <span class="rail-feature-callout-label">New feature</span>
        </button>
      </Transition>
    </Teleport>
  </aside>
</template>

<style scoped>
.app-sidebar {
  width: 316px;
  height: 100%;
  max-height: 100vh;
  max-height: 100dvh;
  flex-shrink: 0;
  background-color: var(--alias-color-background-primary, #fafafa);
  border-right: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  display: flex;
  flex-direction: row;
  transition: width 0.25s ease;
  z-index: 100;
  box-sizing: border-box;
}
.app-sidebar.is-rail-collapsed { width: 256px; }
.app-sidebar.is-panel-collapsed { width: 120px; }
.app-sidebar.is-rail-collapsed.is-panel-collapsed { width: 60px; }

/* LEFT MODULE RAIL */
.sidebar-rail {
  width: 60px;
  min-width: 60px;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  border-right: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background: transparent;
  box-sizing: border-box;
}

.sidebar-rail :deep(.qmt-nav-item--collapsed) {
  width: 36px;
  height: 36px;
}

.sidebar-rail :deep(.qmt-nav-item--collapsed .qmt-nav-item__tile--collapsed) {
  width: 34px;
  height: 34px;
}

.sidebar-rail :deep(.qmt-nav-item--collapsed svg) {
  width: 16px;
  height: 16px;
  stroke-width: 1.5 !important;
}

.sidebar-rail-header {
  height: 60px;
  min-height: 60px;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  box-sizing: border-box;
}

.sidebar-rail-scroll {
  flex: 1;
  min-height: 0;
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 12px 0;
  overflow-y: auto;
  overflow-x: hidden;
}
.sidebar-rail-scroll::-webkit-scrollbar {
  width: 0;
  height: 0;
}

.sidebar-rail-modules-group {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.sidebar-rail-divider {
  width: 24px;
  height: 1px;
  background-color: var(--alias-color-border-subtle, #e5e5e5);
  margin: 4px 0;
  flex-shrink: 0;
}

.sidebar-rail-bottom {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 12px 0 16px;
  flex-shrink: 0;
}

:deep(.rail-collapse-btn) {
  width: 30px !important;
  height: 30px !important;
  flex-shrink: 0;
  border-radius: 9999px !important;
  background-color: var(--alias-color-background-surface-elevated, #ffffff) !important;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5) !important;
  color: var(--alias-color-icon-secondary, #404040) !important;
  box-shadow: 0 1px 2px var(--qmt-color-shadow-faint, rgba(10, 13, 18, 0.05));
}
:deep(.rail-collapse-btn svg) {
  width: 14px !important;
  height: 14px !important;
  stroke-width: 1.5 !important;
}
:deep(.rail-collapse-btn:hover) {
  background-color: var(--alias-color-background-hover, #f5f5f5) !important;
  border-color: var(--alias-color-border-primary, #d4d4d4) !important;
}

:deep(.rail-module-btn:not(.is-active)) {
  opacity: 0.62;
  transition: opacity 0.15s ease;
}
:deep(.rail-module-btn:not(.is-active):hover) {
  opacity: 1;
}

:deep(.rail-module-btn.is-active .qmt-nav-item__tile--collapsed) {
  border: 1.5px solid var(--rail-tile-outline, var(--alias-color-brand-default, #0b529c));
  box-shadow: 0 1px 3px var(--qmt-color-shadow-faint, rgba(10, 13, 18, 0.08));
}

:deep(.rail-utility-btn.is-active) {
  background-color: var(--alias-color-background-surface-elevated, #ffffff) !important;
  border: 1.5px solid var(--alias-color-icon-secondary, #404040) !important;
  color: var(--alias-color-icon-secondary, #404040) !important;
  box-shadow: 0 1px 2px var(--qmt-color-shadow-faint, rgba(10, 13, 18, 0.05));
}

/* RIGHT CONTEXTUAL MODULE PANEL */
.sidebar-panel {
  flex: 1;
  min-width: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
  background: transparent;
}

.sidebar-header-row {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  height: 100%;
}

.app-sidebar.is-panel-collapsed .sidebar-header-row {
  justify-content: center;
}

.rail-restore-btn {
  position: relative;
  width: 34px;
  height: 34px;
  padding: 0;
  border: none;
  border-radius: var(--alias-radius-lg, 8px);
  background: transparent;
  cursor: pointer;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.rail-restore-module-tile,
.rail-restore-arrow-tile {
  position: absolute;
  inset: 0;
  border-radius: var(--alias-radius-lg, 8px);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: opacity 0.16s ease, transform 0.16s ease;
}

.rail-restore-module-tile {
  border: 0.5px solid rgba(0, 0, 0, 0.06);
  opacity: 1;
  transform: scale(1);
}

.rail-restore-module-tile svg,
.rail-restore-arrow-tile svg {
  stroke-width: 1.5 !important;
}

.rail-restore-arrow-tile {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-primary, #d4d4d4);
  color: var(--alias-color-icon-secondary, #404040);
  box-shadow: 0 1px 2px var(--qmt-color-shadow-faint, rgba(10, 13, 18, 0.06));
  opacity: 0;
  transform: scale(0.88);
}

.rail-restore-btn:hover .rail-restore-module-tile,
.rail-restore-btn:focus-visible .rail-restore-module-tile {
  opacity: 0;
  transform: scale(0.88);
}

.rail-restore-btn:hover .rail-restore-arrow-tile,
.rail-restore-btn:focus-visible .rail-restore-arrow-tile {
  opacity: 1;
  transform: scale(1);
}

/* Skipped onboarding blinking red notification dot on collapsed modules icon */
.rail-feature-dot {
  position: absolute;
  top: -3px;
  right: -3px;
  width: 8px;
  height: 8px;
  border-radius: 9999px;
  background-color: var(--alias-color-icon-error, #e7000b);
  box-shadow: 0 0 0 2px var(--alias-color-background-primary, #fafafa);
  pointer-events: none;
  z-index: 4;
  animation: railFeatureDotBlink 3.2s ease-in-out infinite;
}

.rail-feature-dot::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: 9999px;
  background-color: var(--alias-color-icon-error, #e7000b);
  opacity: 0;
  animation: railFeatureDotPing 3.2s cubic-bezier(0, 0, 0.2, 1) infinite;
}

@keyframes railFeatureDotBlink {
  0%, 100% {
    opacity: 1;
    transform: scale(1);
  }
  10% {
    opacity: 0.35;
    transform: scale(0.86);
  }
  20% {
    opacity: 1;
    transform: scale(1.08);
  }
  30% {
    opacity: 0.4;
    transform: scale(0.9);
  }
  40%, 92% {
    opacity: 1;
    transform: scale(1);
  }
}

@keyframes railFeatureDotPing {
  0% {
    transform: scale(1);
    opacity: 0.65;
  }
  36% {
    transform: scale(2.4);
    opacity: 0;
  }
  100% {
    transform: scale(2.4);
    opacity: 0;
  }
}

/* Floating "New feature" mini-popover (teleported so sidebar UI never shifts) */
.rail-feature-callout {
  position: fixed;
  z-index: 1200;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  border-radius: var(--alias-radius-lg, 8px);
  border: 1px solid var(--alias-color-border-primary, #d4d4d4);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  color: var(--alias-color-text-secondary, #404040);
  box-shadow:
    0 8px 20px -4px var(--qmt-color-shadow-subtle, rgba(10, 13, 18, 0.12)),
    0 2px 6px -2px var(--qmt-color-shadow-faint, rgba(10, 13, 18, 0.06));
  font-family: var(--qmt-font-family-sans);
  font-size: var(--qmt-font-size-xs, 12px);
  font-weight: 600;
  line-height: 16px;
  letter-spacing: 0;
  white-space: nowrap;
  cursor: pointer;
  user-select: none;
  transition: border-color 0.15s ease, box-shadow 0.15s ease, transform 0.15s ease;
}

.rail-feature-callout:hover {
  border-color: var(--alias-color-border-brand-primary, #0b529c);
  box-shadow:
    0 10px 24px -4px var(--qmt-color-shadow-subtle, rgba(10, 13, 18, 0.16)),
    0 2px 6px -2px var(--qmt-color-shadow-faint, rgba(10, 13, 18, 0.08));
}

.rail-feature-callout:focus-visible {
  outline: 2px solid var(--alias-color-border-brand-primary, #0b529c);
  outline-offset: 2px;
}

.rail-feature-callout-arrow {
  position: absolute;
  top: -5px;
  left: var(--callout-arrow-left, 19px);
  width: 8px;
  height: 8px;
  transform: translateX(-50%) rotate(45deg);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border-top: 1px solid var(--alias-color-border-primary, #d4d4d4);
  border-left: 1px solid var(--alias-color-border-primary, #d4d4d4);
  pointer-events: none;
  transition: border-color 0.15s ease;
}

.rail-feature-callout:hover .rail-feature-callout-arrow {
  border-top-color: var(--alias-color-border-brand-primary, #0b529c);
  border-left-color: var(--alias-color-border-brand-primary, #0b529c);
}

.rail-feature-callout-dot {
  width: 6px;
  height: 6px;
  border-radius: 9999px;
  background-color: var(--alias-color-icon-error, #e7000b);
  flex-shrink: 0;
}

.rail-feature-callout-label {
  background: transparent;
  color: var(--alias-color-text-secondary, #404040);
}

.rail-feature-callout-fade-enter-active,
.rail-feature-callout-fade-leave-active {
  transition: opacity 0.2s ease, transform 0.2s cubic-bezier(0.16, 1, 0.3, 1);
}

.rail-feature-callout-fade-enter-from,
.rail-feature-callout-fade-leave-to {
  opacity: 0;
  transform: translateY(-4px) scale(0.96);
}

@media (prefers-reduced-motion: reduce) {
  .rail-feature-dot,
  .rail-feature-dot::after {
    animation: none;
  }
}

.collapsed-module-code-btn {
  width: 34px;
  height: 34px;
  border-radius: var(--alias-radius-lg, 8px);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  color: var(--alias-color-text-secondary, #404040);
  font-family: var(--qmt-font-family-sans);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 700;
  line-height: 1;
  letter-spacing: 0.02em;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  box-shadow: 0 1px 2px var(--qmt-color-shadow-faint, rgba(10, 13, 18, 0.04));
  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
}

.collapsed-module-code-btn:hover,
.collapsed-module-code-btn.is-expanded {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  border-color: var(--alias-color-border-primary, #d4d4d4);
}

.sidebar-panel :deep(.module-title-trigger) {
  flex: 1;
  min-width: 0;
  height: 36px;
  min-height: 36px;
  max-height: 36px;
  padding: 4px 8px;
  gap: 6px;
  border-radius: var(--alias-radius-lg, 8px);
  background-color: transparent;
  border-color: transparent;
}
.sidebar-panel :deep(.module-title-trigger:hover) {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  border-color: transparent;
}
.sidebar-panel :deep(.module-title-trigger .qmt-nav-item__title) {
  font-size: var(--qmt-font-size-sm, 14px);
  font-weight: 600;
  line-height: 20px;
}

.sidebar-panel :deep(.qmt-nav-item--sidebar) {
  min-height: 34px;
  padding: 6px 10px;
  gap: 9px;
}

.sidebar-panel :deep(.qmt-nav-item--sub-item) {
  min-height: 32px;
  padding: 5px 10px 5px 30px;
  gap: 8px;
}

.sidebar-panel :deep(.qmt-nav-item--collapsed) {
  width: 36px;
  height: 36px;
}

.sidebar-panel :deep(.qmt-nav-item__label) {
  font-size: var(--qmt-font-size-xs, 12px);
  line-height: 18px;
}

.sidebar-panel :deep(.qmt-nav-item svg) {
  stroke-width: 1.5 !important;
}

.sidebar-panel :deep(.qmt-nav-item--sidebar .qmt-nav-item__icon) {
  width: 15px;
  height: 15px;
}

.sidebar-panel :deep(.qmt-nav-item--sub-item .qmt-nav-item__icon) {
  width: 14px;
  height: 14px;
}

.sidebar-panel :deep(.qmt-nav-item--collapsed svg) {
  width: 16px;
  height: 16px;
}

.sidebar-panel :deep(.qmt-nav-item__chevron) {
  width: 14px;
  height: 14px;
}

.sidebar-panel :deep(.qmt-nav-item--light.qmt-nav-item--active-neutral.is-active) {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border-color: var(--alias-color-border-subtle, #e5e5e5);
}

/* Sidebar Top Header: matches 60px topbar height with bottom separator line */
.sidebar-header-wrapper {
  height: 60px;
  min-height: 60px;
  max-height: 60px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  padding: 0 14px;
  margin-bottom: 12px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  transition: padding 0.25s ease;
  box-sizing: border-box;
}
.app-sidebar.is-panel-collapsed .sidebar-header-wrapper {
  padding: 0;
  justify-content: center;
}

.sidebar-header-relative {
  position: relative;
  width: 100%;
  height: 100%;
}

.collapsed-item-container {
  display: flex;
  justify-content: center;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
}

/* BRAND SWITCHER DROPDOWN MENU */
.brand-dropdown-menu {
  position: absolute;
  top: calc(100% - 8px);
  left: 0;
  width: 100%;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--qmt-dropdown-panel-radius, 14px);
  box-shadow: 0 12px 24px -4px rgba(10, 13, 18, 0.12), 0 4px 8px -2px rgba(10, 13, 18, 0.05);
  z-index: 999;
  padding: var(--qmt-dropdown-panel-padding, 6px);
  display: flex;
  flex-direction: column;
  gap: 2px;
  animation: dropFade 0.2s ease-out;
  box-sizing: border-box;
}

.brand-dropdown-menu.collapsed-dropdown {
  left: calc(100% + 14px);
  top: 10px;
  width: 212px;
}

@keyframes dropFade {
  from { opacity: 0; transform: translateY(-5px); }
  to { opacity: 1; transform: translateY(0); }
}

.dropdown-item-wrapper {
  position: relative;
  width: 100%;
}

.dropdown-divider {
  height: 1px;
  background-color: var(--alias-color-border-subtle, #e5e5e5);
  margin: 4px 6px;
}

:deep(.logout-nav-item) {
  color: var(--alias-color-text-secondary, #404040) !important;
}
:deep(.logout-nav-item .qmt-nav-item__icon) {
  color: var(--qmt-dropdown-item-icon-lifecycle, var(--alias-color-icon-tertiary, #737373)) !important;
  transition: color 0.14s ease;
}
:deep(.logout-nav-item:hover),
:deep(.logout-nav-item:focus-visible) {
  background-color: var(--alias-color-background-error-surface, #fef2f2) !important;
  color: var(--alias-color-text-error, #c10007) !important;
}
:deep(.logout-nav-item:hover .qmt-nav-item__label),
:deep(.logout-nav-item:focus-visible .qmt-nav-item__label) {
  color: var(--alias-color-text-error, #c10007) !important;
}
:deep(.logout-nav-item:hover .qmt-nav-item__icon),
:deep(.logout-nav-item:focus-visible .qmt-nav-item__icon) {
  color: var(--alias-color-icon-error, #e7000b) !important;
}

/* SUBMENU SYSTEM (Minimized to match sidebar dropdown proportions) */
.brand-submenu-menu {
  position: absolute;
  top: 0;
  left: calc(100% + 8px);
  width: 212px;
  max-height: 380px;
  overflow-y: auto;
  overflow-x: hidden;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--qmt-dropdown-panel-radius, 14px);
  box-shadow: 0 10px 25px -5px rgba(10, 13, 18, 0.08), 0 8px 10px -6px rgba(10, 13, 18, 0.04);
  z-index: 1000;
  padding: 6px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  animation: subFade 0.15s ease-out;
  box-sizing: border-box;
}

.brand-submenu-menu::-webkit-scrollbar {
  width: 5px;
}
.brand-submenu-menu::-webkit-scrollbar-thumb {
  background-color: var(--alias-color-background-tertiary, #e5e5e5);
  border-radius: 9999px;
}

.submenu-module-card {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 5px 8px;
  min-height: 32px;
  border-radius: 8px;
  cursor: pointer;
  transition: background-color 0.15s ease;
  user-select: none;
  box-sizing: border-box;
}

.submenu-module-card:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
}

.submenu-module-card.is-active {
  background-color: var(--alias-color-background-brand-blue-surface, #f1f7fe);
}

.submenu-module-tile {
  width: 24px;
  height: 24px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  box-shadow: inset 0 0 0 0.5px rgba(0, 0, 0, 0.05);
}

.submenu-module-tile svg {
  stroke-width: 1.5 !important;
}

.submenu-module-body {
  display: flex;
  flex-direction: column;
  min-width: 0;
  flex: 1;
}

.submenu-module-name {
  font-size: var(--qmt-font-size-xs, 12px);
  font-weight: 500;
  line-height: 18px;
  color: var(--alias-color-text-secondary, #404040);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.submenu-module-card.is-active .submenu-module-name {
  color: var(--alias-color-text-brand-primary, #0b529c);
  font-weight: 600;
}

.submenu-module-pill {
  font-size: var(--qmt-font-size-xs, 12px);
  color: var(--alias-color-text-tertiary, #737373);
  line-height: 1.2;
}

.submenu-module-check {
  color: var(--alias-color-text-brand-primary, #0b529c);
  flex-shrink: 0;
}

@keyframes subFade {
  from { opacity: 0; transform: translateX(-5px); }
  to { opacity: 1; transform: translateX(0); }
}

/* NAV */
.sidebar-nav { 
  flex: 1; 
  min-height: 0; 
  padding: 0 14px; 
  overflow-y: auto; 
  overflow-x: hidden; 
  transition: padding 0.3s ease; 
  display: flex;
  flex-direction: column;
}
.app-sidebar.is-panel-collapsed .sidebar-nav {
  padding: 0;
  align-items: center;
}
.app-sidebar.is-panel-collapsed .sidebar-nav-list {
  align-items: center;
}

.sidebar-nav-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

/* Section Header Titles */
.nav-section-title { 
  font-size: var(--qmt-font-size-xs, 12px); 
  font-weight: 500; 
  line-height: 18px; 
  color: var(--alias-color-text-tertiary, #737373); 
  padding: 6px 10px 4px; 
  text-transform: none;
  letter-spacing: 0;
  margin: 0;
  transition: opacity 0.3s ease;
}
.app-sidebar.is-panel-collapsed .nav-section-title {
  opacity: 0;
  height: 0;
  margin: 0;
  padding: 0;
  overflow: hidden;
}
.collapsed-section-divider {
  width: 24px;
  height: 1.5px;
  border-radius: 9999px;
  background-color: var(--alias-color-border-subtle, #e5e5e5);
  margin: 6px auto;
}

.collapsed-group-popover {
  position: fixed;
  min-width: 214px;
  max-width: 256px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--qmt-dropdown-panel-radius, 14px);
  box-shadow:
    0 12px 24px -4px var(--qmt-color-shadow-medium, rgba(10, 13, 18, 0.12)),
    0 4px 8px -2px var(--qmt-color-shadow-faint, rgba(10, 13, 18, 0.05));
  padding: 6px;
  z-index: 9999;
  box-sizing: border-box;
  font-family: var(--qmt-font-family-sans);
  animation: subFade 0.14s ease-out;
}
.collapsed-group-popover::before {
  content: '';
  position: absolute;
  left: -14px;
  top: 0;
  bottom: 0;
  width: 14px;
  background: transparent;
}

.collapsed-group-popover-title {
  padding: 6px 10px 4px;
  font-size: var(--qmt-font-size-xs, 12px);
  font-weight: 600;
  line-height: 16px;
  color: var(--alias-color-text-tertiary, #737373);
}

.collapsed-group-popover-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.collapsed-group-popover-list :deep(.qmt-nav-item--sidebar) {
  min-height: 34px;
  padding: 6px 10px;
  gap: 9px;
}

.collapsed-group-popover-list :deep(.qmt-nav-item__label) {
  font-size: var(--qmt-font-size-xs, 12px);
  line-height: 18px;
}

.collapsed-group-popover-list :deep(.qmt-nav-item svg) {
  width: 15px;
  height: 15px;
  stroke-width: 1.5 !important;
}

.mt-5 { margin-top: 14px; }
.mt-auto { margin-top: auto; }

/* Collapsible Menu Group Styling (Tree-Branch Connector UI) */
.nav-group {
  display: flex;
  flex-direction: column;
  gap: 0;
  width: 100%;
}

.nav-group-children {
  /* Parent row: 1px border + 10px padding-x + 7.5px (half of 15px icon) = 18.5px icon center -> 18px trunk left */
  --branch-trunk-x: 18px;
  --branch-indent: 30px;
  --branch-span: calc(var(--branch-indent) - var(--branch-trunk-x));
  --branch-gap: 3px;
  --branch-radius: 9px;
  --branch-color: var(--alias-color-border-subtle, #e5e5e5);
  --branch-color-active: var(--alias-color-text-disabled, #a1a1a1);
  --branch-dot-color: var(--alias-color-icon-secondary, #404040);

  list-style: none;
  padding: var(--branch-gap) 0 0 var(--branch-indent);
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

/* Rows above the active child carry the darkened vertical trunk down to it; their own ticks stay subtle */
.nav-branch-row.is-before-active {
  --row-upper-color: var(--branch-color-active);
  --row-lower-color: var(--branch-color-active);
  --row-tick-color: var(--branch-color);
}

/* Active child darkens its incoming upper vertical trunk + horizontal/curved connector into the pill */
.nav-branch-row.is-active {
  --row-upper-color: var(--branch-color-active);
  --row-tick-color: var(--branch-color-active);
  --row-lower-color: var(--branch-color);
}

/* Upper vertical trunk + horizontal branch line (identical border-left primitive at all DPI scales) */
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

/* Lower vertical trunk uses the exact same border-left primitive + left/width box so it never steps or thickens */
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

/* True-vector circular junction dot (8px even box + inset SVG radius avoids CSS border-radius pole clipping) */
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

/* When the last child is active, seat the circular dot directly on the 45° elbow of the curved corner */
.nav-branch-row.is-last .nav-branch-dot {
  left: calc(-1 * var(--branch-span) + 3.3px);
  top: calc(50% - 2.8px);
}

/* Child pill sits cleanly to the right of the tree-branch gutter */
.nav-group-children :deep(.nav-branch-item) {
  position: relative;
  z-index: 1;
  padding-left: 10px;
}

.nav-group-collapsed {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--alias-spacing-xs, 4px);
  width: 100%;
}

.collapsed-item-wrapper {
  display: flex;
  justify-content: center;
  width: 100%;
}

.sidebar-brand-footer {
  padding: var(--alias-spacing-lg, 12px) var(--alias-spacing-xl, 16px) var(--alias-spacing-xl, 16px);
  flex-shrink: 0;
  box-sizing: border-box;
}

.app-sidebar.is-panel-collapsed .sidebar-brand-footer {
  padding: 12px 0 16px;
  display: flex;
  justify-content: center;
}

.sidebar-brand-card {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: var(--alias-radius-xl, 12px);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  text-decoration: none;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.sidebar-brand-card.is-compact {
  padding: 4px;
  border-radius: var(--alias-radius-lg, 8px);
}

.sidebar-brand-card:hover {
  border-color: var(--alias-color-border-primary, #d4d4d4);
  box-shadow: 0 1px 3px var(--qmt-color-shadow-faint, rgba(10, 13, 18, 0.06));
}

.sidebar-brand-logo-wrap {
  width: 30px;
  height: 30px;
  border-radius: var(--alias-radius-md, 6px);
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.sidebar-brand-logo {
  width: 18px;
  height: 18px;
  object-fit: contain;
  display: block;
}

.sidebar-brand-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
  background: transparent;
}

.sidebar-brand-name {
  font-size: var(--qmt-font-size-xs, 12px);
  font-weight: 600;
  line-height: 16px;
  color: var(--alias-color-text-secondary, #404040);
  text-decoration: none;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.sidebar-brand-sub {
  font-size: var(--qmt-font-size-xs, 12px);
  font-weight: 400;
  line-height: 16px;
  color: var(--alias-color-text-tertiary, #737373);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.sidebar-brand-accent {
  color: var(--alias-color-text-brand-primary, #0b529c);
  font-weight: 500;
  text-decoration: none;
}

.sidebar-brand-accent:hover {
  text-decoration: underline;
}

/* Scrollbar */
.sidebar-nav::-webkit-scrollbar {
  width: 6px;
  height: 6px;
}
.sidebar-nav::-webkit-scrollbar-track {
  background: transparent;
}
.sidebar-nav::-webkit-scrollbar-thumb {
  background-color: var(--alias-color-background-tertiary, #e5e5e5);
  border-radius: 9999px;
}
.sidebar-nav::-webkit-scrollbar-thumb:hover {
  background-color: var(--alias-color-border-primary, #d4d4d4);
}
.sidebar-nav {
  scrollbar-width: thin;
  scrollbar-color: var(--alias-color-border-subtle, #e5e5e5) transparent;
}

.mobile-sidebar-backdrop {
  display: none;
}

.mobile-sidebar-close-btn {
  display: none;
}

@media (max-width: 768px) {
  .mobile-sidebar-backdrop {
    display: block;
    position: fixed;
    inset: 0;
    background-color: rgba(10, 13, 18, 0.45);
    backdrop-filter: blur(1px);
    z-index: 1190;
  }

  .mobile-backdrop-fade-enter-active,
  .mobile-backdrop-fade-leave-active {
    transition: opacity 0.2s ease;
  }
  .mobile-backdrop-fade-enter-from,
  .mobile-backdrop-fade-leave-to {
    opacity: 0;
  }

  .app-sidebar {
    position: fixed;
    top: 0;
    left: 0;
    bottom: 0;
    width: min(316px, 88vw) !important;
    transform: translateX(-100%);
    transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1), width 0.24s ease;
    z-index: 1200;
    box-shadow: 0 20px 44px -8px rgba(10, 13, 18, 0.24);
  }

  .app-sidebar.is-rail-collapsed {
    width: min(276px, 86vw) !important;
  }

  .app-sidebar.is-mobile-open {
    transform: translateX(0);
  }

  .mobile-sidebar-close-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 30px;
    height: 30px;
    margin-left: auto;
    border-radius: 9999px;
    border: none;
    background-color: transparent;
    color: var(--alias-color-icon-tertiary, #737373);
    cursor: pointer;
    flex-shrink: 0;
  }
  .mobile-sidebar-close-btn:hover {
    background-color: var(--alias-color-background-hover, #f5f5f5);
    color: var(--alias-color-icon-secondary, #404040);
  }
}
</style>
