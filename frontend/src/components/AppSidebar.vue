<script setup lang="ts">
import { ref, watch, onMounted, onUnmounted, computed } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import {
  Box, ChevronRight, HelpCircle, LayoutDashboard,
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
  Target, Truck, Ship, GitCompare, Send, AlertCircle, Gauge
} from 'lucide-vue-next';
import BaseNavItem from './BaseNavItem.vue';
import { useConfirmModal } from '../composables/useConfirmDelete';
import { useToast } from '../composables/useToast';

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
}

const props = withDefaults(defineProps<Props>(), {
  collapsed: false
});

const emit = defineEmits<{
  (e: 'update:collapsed', value: boolean): void;
}>();

const router = useRouter();
const route = useRoute();
const { toast } = useToast();
const { confirmAction } = useConfirmModal();

const sidebarNavRef = ref<HTMLElement | null>(null);

// Dropdown state
const isDropdownOpen = ref(false);
const isSubmenuOpen = ref(false);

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
  isDropdownOpen.value = !isDropdownOpen.value;
  isSubmenuOpen.value = false;
};

const closeDropdown = () => {
  isDropdownOpen.value = false;
  isSubmenuOpen.value = false;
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

const navigateToModule = (routePath: string) => {
  closeDropdown();
  router.push(routePath);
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
        { isHeader: true, label: 'COMPANY SETUP' },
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
        { isHeader: true, label: 'SOURCE-TO-AWARD' },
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
        { isHeader: true, label: 'PROCURE-TO-PAY' },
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
        { isHeader: true, label: 'SUPPLIERS' },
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
        { isHeader: true, label: 'GOVERNANCE & SETUP' },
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
        { isHeader: true, label: 'PLANNING & CASCADING' },
        { to: '/pms/periods', label: 'Performance Periods', icon: 'CalendarRange' },
        { to: '/pms/scorecards', label: 'Scorecards', icon: 'Target' },
        { to: '/pms/agreements', label: 'Performance Agreements', icon: 'FileText' },
        { isHeader: true, label: 'EXECUTION & REPORTING' },
        { to: '/pms/action-plans', label: 'Action Plans', icon: 'ClipboardList' },
        { to: '/pms/measure-actuals', label: 'Measure Actuals', icon: 'Activity' },
        { to: '/pms/progress-reports', label: 'Progress Reports', icon: 'BarChart3' },
        { isHeader: true, label: 'MONITORING & REVIEW' },
        { to: '/pms/reviews', label: 'Performance Reviews', icon: 'ClipboardCheck' },
        { to: '/pms/monthly-results', label: 'Monthly Results', icon: 'PieChart' },
        { to: '/pms/feedback', label: 'Performance Feedback', icon: 'Megaphone' },
        { isHeader: true, label: 'MONITORING SETUP & GROUPS' },
        { to: '/pms/teams', label: 'Performance Teams', icon: 'Users' },
        { to: '/pms/stakeholder-groups', label: 'Stakeholder Groups', icon: 'Globe' },
        { to: '/pms/monitoring-setup', label: 'Monitoring Setup', icon: 'Sliders' }
      ]
    };
  } else if (path.startsWith('/hr')) {
    return {
      id: 'hr',
      name: 'Human Resource',
      icon: 'Users',
      iconColor: 'var(--alias-color-text-accent-primary-default, #8200DB)',
      iconBg: 'var(--alias-color-background-accent-primary-surface-default, #FAF5FF)',
      menu: [
        { isHeader: true, label: 'USER AND ACCESS' },
        {
          isGroup: true,
          label: 'Employees',
          icon: 'Users',
          children: [
            { to: '/hr/employees', label: 'Employee Directory', icon: 'UserCheck' },
            { to: '/hr/movements', label: 'Employee Movement', icon: 'ArrowLeftRight' }
          ]
        },
        { isHeader: true, label: 'Organization & Structure' },
        { to: '/hr/org-structures', label: 'Org Structures', icon: 'Network' },
        { isHeader: true, label: 'Work Calendar & Shifts' },
        { to: '/hr/calendar', label: 'Calendar', icon: 'CalendarDays' },
        { to: '/hr/shift-patterns', label: 'Shift Patterns', icon: 'Repeat' },
        { to: '/hr/attendance', label: 'Daily Attendance', icon: 'Clock' },
        { to: '/hr/shift-swaps', label: 'Shift Swaps', icon: 'ArrowLeftRight' },
        { isHeader: true, label: 'LEAVE & ABSENCE' },
        {
          isGroup: true,
          label: 'Leave',
          icon: 'Calendar',
          children: [
            { to: '/hr/leave-requests', label: 'Leave Requests', icon: 'FileText' },
            { to: '/hr/leave-allocations', label: 'Leave Allocations', icon: 'Layers' },
            { to: '/hr/leave-balances', label: 'Leave Balances', icon: 'Scale' },
            { to: '/hr/leave-encashments', label: 'Leave Encashments', icon: 'Receipt' },
            { to: '/hr/leave-policies', label: 'Leave Policies', icon: 'ShieldCheck' }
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
        { isHeader: true, label: 'Stock & Storage' },
        { to: '/inventory/stock-summary', label: 'Stock Summary', icon: 'LayoutGrid' }
      ]
    };
  }
});

// Auto-expand the collapsible group that owns the active route (e.g. deep links, Global Search, cross-module links)
watch(
  () => route.path,
  () => {
    for (const item of activeModule.value.menu as any[]) {
      if (item.isGroup && isGroupActive(item)) {
        expandedGroups.value[item.label] = true;
      }
    }
  },
  { immediate: true }
);

onMounted(() => {
  window.addEventListener('click', closeDropdown);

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
  if (sidebarNavRef.value) {
    sidebarNavRef.value.removeEventListener('scroll', handleScroll);
  }
});
</script>

<template>
  <aside :class="['app-sidebar', { collapsed: props.collapsed }]">
    <!-- Sidebar Header Frame (Figma QMT Node 3345:24551 Type=Mega & Type=Collapsed) -->
    <div class="sidebar-header-wrapper">
      <div class="sidebar-header-relative w-full">
        <!-- Collapsed State: 40px square icon with dark tooltip -->
        <div v-if="props.collapsed" class="collapsed-item-container">
          <BaseNavItem
            type="collapsed"
            :icon="iconsMap[activeModule.icon] || Box"
            :label="activeModule.name"
            :tile-bg="activeModule.iconBg"
            :tile-color="activeModule.iconColor"
            :expanded="isDropdownOpen"
            @click="toggleDropdown"
          />
        </div>

        <!-- Expanded State: 56px rich mega item with tile, title, and chevron -->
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
          @click="toggleDropdown"
        />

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
                @click="navigateToModule(mod.route)"
              >
                <div class="submenu-module-tile" :style="{ backgroundColor: mod.iconBg }">
                  <component 
                    :is="mod.icon" 
                    :size="16" 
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
                @click="navigateToModule(mod.route)"
              >
                <div class="submenu-module-tile" :style="{ backgroundColor: mod.iconBg }">
                  <component 
                    :is="mod.icon" 
                    :size="16" 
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
        <li v-for="(item, idx) in activeModule.menu" :key="item.label">
          <!-- SECTION HEADER TITLE -->
          <template v-if="item.isHeader">
            <div v-if="!props.collapsed" :class="['nav-section-title', idx > 0 ? 'mt-5' : '']">
              {{ item.label }}
            </div>
          </template>

          <!-- REGULAR MENU ITEMS -->
          <template v-else>
            <!-- COLLAPSED SIDEBAR (Icon-only rails with dark hover tooltips) -->
            <template v-if="props.collapsed">
              <div v-if="item.isGroup && item.children && item.children.length > 0" class="nav-group-collapsed">
                <div v-for="child in item.children" :key="child.to" class="collapsed-item-wrapper">
                  <BaseNavItem
                    type="collapsed"
                    :to="child.to"
                    :icon="iconsMap[child.icon] || Users"
                    :label="child.label"
                    :active="isChildActive(child.to)"
                  />
                </div>
              </div>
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

    <!-- Sidebar Footer Actions (Fixed at bottom with transition border-top) -->
    <div class="sidebar-bottom-actions">
      <template v-if="props.collapsed">
        <BaseNavItem type="collapsed" to="/settings" :icon="Settings" label="Settings" :active="isChildActive('/settings')" />
        <BaseNavItem type="collapsed" to="/help" :icon="HelpCircle" label="Help" :active="isChildActive('/help')" />
      </template>
      <template v-else>
        <BaseNavItem type="sidebar" to="/settings" :icon="Settings" label="Settings" :active="isChildActive('/settings')" />
        <BaseNavItem type="sidebar" to="/help" :icon="HelpCircle" label="Help" :active="isChildActive('/help')" />
      </template>
    </div>
  </aside>
</template>

<style scoped>
.app-sidebar {
  width: 284px;
  height: 100%;
  max-height: 100vh;
  max-height: 100dvh;
  flex-shrink: 0;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border-right: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  display: flex;
  flex-direction: column;
  transition: width 0.3s ease;
  z-index: 100;
  box-sizing: border-box;
}
.app-sidebar.collapsed { width: 68px; }

/* Sidebar Top Menu Frame: Top 16px, Left/Right 16px, Bottom gap 20px */
.sidebar-header-wrapper {
  height: 72px;
  min-height: 72px;
  max-height: 72px;
  flex-shrink: 0;
  display: flex;
  align-items: stretch;
  padding: var(--alias-spacing-xl, 16px) var(--alias-spacing-xl, 16px) 0 var(--alias-spacing-xl, 16px);
  margin-bottom: var(--alias-spacing-2xl, 20px);
  transition: padding 0.3s ease;
  box-sizing: border-box;
}
.app-sidebar.collapsed .sidebar-header-wrapper {
  height: 72px;
  min-height: 72px;
  max-height: 72px;
  padding: var(--alias-spacing-xl, 16px) 0;
  margin-bottom: var(--alias-spacing-2xl, 20px);
  display: flex;
  justify-content: center;
  align-items: center;
  box-sizing: border-box;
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
  left: calc(100% + 12px);
  top: 0;
  width: 220px;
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
:deep(.logout-nav-item:hover .qmt-nav-item__icon),
:deep(.logout-nav-item:focus-visible .qmt-nav-item__icon) {
  color: var(--alias-color-icon-error, #e7000b) !important;
}

/* SUBMENU SYSTEM */
.brand-submenu-menu {
  position: absolute;
  top: 0;
  left: calc(100% + 8px);
  width: 250px;
  max-height: 440px;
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
  gap: 10px;
  padding: 6px 8px;
  border-radius: 8px;
  cursor: pointer;
  transition: background-color 0.15s ease;
  user-select: none;
}

.submenu-module-card:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
}

.submenu-module-card.is-active {
  background-color: var(--alias-color-background-brand-blue-surface, #f1f7fe);
}

.submenu-module-tile {
  width: 30px;
  height: 30px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  box-shadow: inset 0 0 0 0.5px rgba(0, 0, 0, 0.05);
}

.submenu-module-body {
  display: flex;
  flex-direction: column;
  min-width: 0;
  flex: 1;
}

.submenu-module-name {
  font-size: var(--qmt-font-size-sm, 14px);
  font-weight: 500;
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
  padding: 0 var(--alias-spacing-xl, 16px); 
  overflow-y: auto; 
  overflow-x: hidden; 
  transition: padding 0.3s ease; 
  display: flex;
  flex-direction: column;
}
.app-sidebar.collapsed .sidebar-nav {
  padding: 0;
  align-items: center;
}

.sidebar-nav-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: var(--alias-spacing-xs, 4px);
}

/* Section Header Titles */
.nav-section-title { 
  font-size: 12px; 
  font-weight: 500; 
  line-height: 18px; 
  color: var(--alias-color-text-tertiary, #737373); 
  padding: var(--alias-spacing-md, 8px) var(--alias-spacing-md, 8px) 6px var(--alias-spacing-md, 8px); 
  text-transform: uppercase;
  letter-spacing: 0;
  margin: 0;
  transition: opacity 0.3s ease;
}
.app-sidebar.collapsed .nav-section-title {
  opacity: 0;
  height: 0;
  margin: 0;
  padding: 0;
  overflow: hidden;
}
.mt-5 { margin-top: var(--alias-spacing-2xl, 20px); }
.mt-auto { margin-top: auto; }

/* Collapsible Menu Group Styling (Tree-Branch Connector UI) */
.nav-group {
  display: flex;
  flex-direction: column;
  gap: 0;
  width: 100%;
}

.nav-group-children {
  /* Parent row: 1px border + 12px padding-x + 9px (half of 18px icon) = 22px icon center -> 21px trunk left */
  --branch-trunk-x: 21px;
  --branch-indent: 36px;
  --branch-span: calc(var(--branch-indent) - var(--branch-trunk-x));
  --branch-gap: 4px;
  --branch-radius: 10px;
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
  padding: var(--alias-spacing-xl, 16px);
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: var(--alias-spacing-xs, 4px);
  box-sizing: border-box;
}
.app-sidebar.collapsed .sidebar-bottom-actions {
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  padding: var(--alias-spacing-xl, 16px) 0;
  align-items: center;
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
</style>
