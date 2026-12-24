<script setup lang="ts">
import { ref, watch, onMounted, onUnmounted, computed } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import {
  Box, ChevronRight, HelpCircle, LayoutDashboard, FileText, Home, Settings, LogOut, ShoppingBag, ShoppingCart, Building2, Users, UserCheck, LayoutGrid, Database, User, Sliders, BarChart3, Utensils, GitBranch, ShieldCheck, Key, Briefcase, Layers, Award, GitPullRequest, PanelLeft, FolderTree, Network, GraduationCap, BadgeCheck, ClipboardList, Activity, Calendar, Clock, Repeat, CalendarRange, ArrowLeftRight, CalendarDays, Umbrella, GitCommit, PieChart, Banknote, ListFilter, Fingerprint, UserMinus, CheckSquare, Receipt, ClipboardCheck, Calculator, Megaphone, LifeBuoy, Check, Lock, Scale, Route, Globe, Target, Truck, Ship, GitCompare, Send, AlertCircle, Gauge, X
} from 'lucide-vue-next';
import BaseNavItem from './BaseNavItem.vue';
import haletaLogoUrl from '../../../assets/haleta-logo.svg';
import { useConfirmModal } from '../../../composables/useConfirmDelete';
import { useToast } from '../../../composables/useToast';
import { getModuleTargetRoute } from '../../../composables/useModuleState';
import { useHelpCenter } from '../../../composables/useHelpCenter';
import { pmsSidebarMenu } from '../../../views/pms/sidebar';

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
const { openHelpDrawer, registerRoutePageIcon } = useHelpCenter();

const handleRailHelpClick = (e: Event) => {
  if (route.path.startsWith('/help')) {
    return;
  }
  e.preventDefault();
  openHelpDrawer({ path: route.path });
};
const { confirmAction } = useConfirmModal();

const sidebarNavRef = ref<HTMLElement | null>(null);

// Dropdown & collapsed group popover state
const isDropdownOpen = ref(false);
const isSubmenuOpen = ref(false);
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
      menu: pmsSidebarMenu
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
  } else if (path.startsWith('/help')) {
    return {
      id: 'help',
      name: 'Help Center',
      icon: 'HelpCircle',
      iconColor: 'var(--alias-color-icon-brand, #0B529C)',
      iconBg: 'var(--alias-color-background-brand-blue-surface, #F1F7FE)',
      menu: [
        { to: '/help', label: 'Help Center', icon: 'HelpCircle' }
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
      if (item.to && item.icon && iconsMap[item.icon]) {
        registerRoutePageIcon(item.to, iconsMap[item.icon]);
      }
      if (item.isGroup && Array.isArray(item.children)) {
        for (const child of item.children) {
          if (child.to && child.icon && iconsMap[child.icon]) {
            registerRoutePageIcon(child.to, iconsMap[child.icon]);
          }
        }
        if (isGroupActive(item)) {
          expandedGroups.value[item.label] = true;
        }
      }
    }
  },
  { immediate: true }
);

watch(
  () => props.collapsed,
  () => {
    closeCollapsedGroupMenu();
  }
);

const handleKeydown = (e: KeyboardEvent) => {
  if (e.key === 'Escape') {
    closeDropdown();
    closeMobileDrawer();
  }
};

onMounted(() => {
  window.addEventListener('click', closeDropdown);
  window.addEventListener('keydown', handleKeydown);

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
  cancelCloseCollapsedGroupMenu();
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
        'collapsed': props.collapsed,
        'is-panel-collapsed': props.collapsed,
        'is-mobile-open': props.mobileOpen
      }
    ]"
  >
    <!-- Single White Contextual Sidebar Panel -->
    <div class="sidebar-panel">
      <!-- Top Menu Section (Previous Sidebar Mega Module Switcher) -->
      <div class="sidebar-header-wrapper">
        <div class="sidebar-header-relative w-full">
          <div class="sidebar-header-row">
            <!-- Collapsed State: Centered 36x36 icon tile trigger -->
            <div v-if="props.collapsed" class="collapsed-item-container">
              <BaseNavItem
                type="collapsed"
                :label="activeModule.name"
                :icon="iconsMap[activeModule.icon] || Box"
                :tile-bg="activeModule.iconBg"
                :tile-color="activeModule.iconColor"
                :expanded="isDropdownOpen"
                @click="toggleDropdown"
              />
            </div>

            <!-- Expanded State: 56px rich mega item with tile, title, subtitle, and chevron -->
            <BaseNavItem
              v-else
              type="mega"
              :label="activeModule.name"
              supporting-text="Haleta ERP"
              :icon="iconsMap[activeModule.icon] || Box"
              :tile-bg="activeModule.iconBg"
              :tile-color="activeModule.iconColor"
              :show-chevron="true"
              :expanded="isDropdownOpen"
              custom-class="module-switcher-trigger"
              @click="toggleDropdown"
            />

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
          <li v-for="(item, idx) in activeModule.menu" :key="item.isDivider ? `div-${item.label}` : item.isHeader ? `hdr-${item.label}` : item.to || `grp-${item.label}`">
            <!-- TEMPORARY DESIGNER SECTION DIVIDER LINE -->
            <template v-if="item.isDivider">
              <div
                v-if="!props.collapsed"
                :class="['nav-designer-divider', idx > 0 ? 'has-top-space' : '']"
                role="separator"
                :aria-label="item.label"
              >
                <span class="nav-designer-divider-line" />
                <span v-if="item.label" class="nav-designer-divider-label">{{ item.label }}</span>
                <span class="nav-designer-divider-line" />
              </div>
              <div
                v-else-if="idx > 0"
                class="collapsed-section-divider"
                :title="item.label"
              />
            </template>

            <!-- SECTION HEADER TITLE -->
            <template v-else-if="item.isHeader">
              <div v-if="!props.collapsed" :class="['nav-section-title', idx > 0 && !activeModule.menu[idx - 1]?.isDivider ? 'mt-5' : '']">
                {{ item.label }}
              </div>
              <div
                v-else-if="idx > 0 && !activeModule.menu[idx - 1]?.isDivider"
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
                  :icon="(item.icon && iconsMap[item.icon]) || Database"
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
                  :icon="(item.icon && iconsMap[item.icon]) || LayoutDashboard"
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
                  :icon="(item.icon && iconsMap[item.icon]) || LayoutDashboard"
                  :label="item.label"
                  :active="isChildActive(item.to)"
                />

                <!-- Collapsible Group Item (parent highlights ONLY when collapsed & a child is active) -->
                <div v-else class="nav-group" :class="{ 'is-expanded': isGroupExpanded(item) }">
                  <BaseNavItem
                    type="sidebar"
                    :icon="(item.icon && iconsMap[item.icon]) || Database"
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
                        'is-last': cIdx === (item.children?.length ?? 0) - 1,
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
                        :icon="(child.icon && iconsMap[child.icon]) || Users"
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

      <!-- Sidebar Bottom Section: Settings & Help + Brand Card -->
      <div class="sidebar-bottom-actions">
        <template v-if="props.collapsed">
          <BaseNavItem
            type="collapsed"
            :to="getModuleTargetRoute('settings', '/settings')"
            :icon="Settings"
            label="Settings"
            :active="isChildActive('/settings')"
          />
          <BaseNavItem
            type="collapsed"
            :to="isChildActive('/help') ? '/help' : undefined"
            :icon="HelpCircle"
            label="Help"
            :active="isChildActive('/help')"
            @click="handleRailHelpClick"
          />
        </template>
        <template v-else>
          <BaseNavItem
            type="sidebar"
            :to="getModuleTargetRoute('settings', '/settings')"
            :icon="Settings"
            label="Settings"
            :active="isChildActive('/settings')"
          />
          <BaseNavItem
            type="sidebar"
            :to="isChildActive('/help') ? '/help' : undefined"
            :icon="HelpCircle"
            label="Help"
            :active="isChildActive('/help')"
            @click="handleRailHelpClick"
          />
        </template>
      </div>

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
  </aside>
</template>

<style scoped>
.app-sidebar {
  width: 316px;
  height: 100%;
  max-height: 100vh;
  max-height: 100dvh;
  flex-shrink: 0;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border-right: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  display: flex;
  flex-direction: column;
  transition: width 0.25s ease;
  z-index: 100;
  box-sizing: border-box;
}
.app-sidebar.collapsed,
.app-sidebar.is-panel-collapsed {
  width: 68px;
}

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

.collapsed-module-code-btn {
  width: 34px;
  height: 34px;
  border-radius: var(--alias-radius-lg, 8px);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  color: var(--alias-color-text-secondary, #404040);
  font-family: var(--qmt-font-family-sans);
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 700;
  line-height: 1;
  letter-spacing: 0;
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
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  line-height: var(--qmt-line-height-md, 20px);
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
  font-size: var(--qmt-font-size-md, 14px);
  line-height: var(--qmt-line-height-md, 20px);
}

.sidebar-panel :deep(.qmt-nav-item__supporting),
.sidebar-panel :deep(.qmt-nav-item__badge) {
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: var(--qmt-line-height-sm, 18px);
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

/* Sidebar Top Header: matches previous mega module switcher framing */
.sidebar-header-wrapper {
  height: 72px;
  min-height: 72px;
  max-height: 72px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  padding: var(--alias-spacing-xl, 16px) var(--alias-spacing-xl, 16px) 0 var(--alias-spacing-xl, 16px);
  margin-bottom: var(--alias-spacing-xl, 16px);
  border-bottom: none;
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
  top: calc(100% + 8px);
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
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  line-height: var(--qmt-line-height-sm, 18px);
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
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
  line-height: var(--qmt-line-height-sm, 18px);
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
  font-size: var(--qmt-font-size-sm, 13px); 
  font-weight: 500; 
  line-height: var(--qmt-line-height-sm, 18px); 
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

.nav-designer-divider {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 10px;
  margin-bottom: 2px;
}

.nav-designer-divider.has-top-space {
  margin-top: 16px;
}

.nav-designer-divider-line {
  flex: 1;
  height: 1px;
  background-color: var(--alias-color-border-subtle, #e5e5e5);
}

.nav-designer-divider-label {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  line-height: var(--qmt-line-height-sm, 18px);
  color: var(--alias-color-text-brand-primary, #0b529c);
  white-space: nowrap;
  flex-shrink: 0;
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
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  line-height: var(--qmt-line-height-sm, 18px);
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
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: var(--qmt-line-height-sm, 18px);
}

.collapsed-group-popover-list :deep(.qmt-nav-item__supporting),
.collapsed-group-popover-list :deep(.qmt-nav-item__badge) {
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: var(--qmt-line-height-sm, 18px);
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

.sidebar-bottom-actions {
  padding: 12px var(--alias-spacing-xl, 16px) 4px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
  box-sizing: border-box;
}
.app-sidebar.collapsed .sidebar-bottom-actions,
.app-sidebar.is-panel-collapsed .sidebar-bottom-actions {
  padding: 12px 0 4px;
  align-items: center;
}

.collapsed-item-container {
  display: flex;
  justify-content: center;
  align-items: center;
  width: 100%;
  height: 100%;
}

.sidebar-panel :deep(.module-switcher-trigger) {
  flex: 1;
  min-width: 0;
  background-color: var(--alias-color-background-primary, #fafafa);
  transition: background-color 0.15s ease, border-color 0.15s ease;
}
.sidebar-panel :deep(.module-switcher-trigger:hover),
.sidebar-panel :deep(.module-switcher-trigger.is-expanded) {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
}

.sidebar-brand-footer {
  padding: 8px var(--alias-spacing-xl, 16px) var(--alias-spacing-xl, 16px);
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
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  line-height: var(--qmt-line-height-sm, 18px);
  color: var(--alias-color-text-secondary, #404040);
  text-decoration: none;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.sidebar-brand-sub {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 400;
  line-height: var(--qmt-line-height-sm, 18px);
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

.app-sidebar.is-panel-collapsed .sidebar-header-wrapper,
.app-sidebar.collapsed .sidebar-header-wrapper {
  height: 72px;
  min-height: 72px;
  max-height: 72px;
  padding: var(--alias-spacing-xl, 16px) 0 0;
  display: flex;
  justify-content: center;
  align-items: center;
  box-sizing: border-box;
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
