import { ref, shallowRef, type Component } from 'vue';
import {
  Activity,
  BarChart3,
  Box,
  Building2,
  Calendar,
  CalendarRange,
  ClipboardCheck,
  ClipboardList,
  Clock,
  FileText,
  Gauge,
  HelpCircle,
  LayoutDashboard,
  LifeBuoy,
  Network,
  Scale,
  Settings,
  ShoppingCart,
  Sliders,
  Target,
  Users
} from 'lucide-vue-next';
import { findCatalogItemByPath } from '../utils/globalSearchCatalog';

export interface HelpContextOverride {
  title?: string;
  path?: string;
  module?: string;
  icon?: Component;
}

export interface ResolvedHelpContext {
  title: string;
  path: string;
  module: string;
  icon: Component;
}

const isHelpDrawerOpen = ref(false);
const helpContextTitle = ref('Help Center');
const helpContextPath = ref('/help');
const helpContextModule = ref('Haleta ERP');
const helpContextIcon = shallowRef<Component>(LifeBuoy);

// Active sidebar icon synced from AppSidebar.vue whenever route changes
const syncedRouteIconMap = new Map<string, Component>();

function titleCaseSegment(segment: string): string {
  return segment
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

export function resolveModuleName(path: string): string {
  const clean = (path || '').split('?')[0].split('#')[0];
  if (clean.startsWith('/procurement')) return 'Procurement';
  if (clean.startsWith('/pms')) return 'Performance Management';
  if (clean.startsWith('/hr')) return 'Human Resources';
  if (clean.startsWith('/inventory')) return 'Inventory';
  if (clean.startsWith('/company-setup')) return 'Company Setup';
  if (clean.startsWith('/settings')) return 'Settings';
  if (clean.startsWith('/help')) return 'Help Center';
  return 'Haleta ERP';
}

export function resolveFallbackPageIcon(path: string): Component {
  const clean = (path || '').split('?')[0].split('#')[0].toLowerCase();
  if (clean === '/' || clean === '/home') return LayoutDashboard;
  if (clean.startsWith('/help')) return HelpCircle;
  if (clean.startsWith('/settings')) return Settings;
  if (clean.startsWith('/company-setup')) return Building2;

  // PMS icons
  if (clean.includes('/pms/periods')) return CalendarRange;
  if (clean.includes('/pms/scorecards')) return Target;
  if (clean.includes('/pms/agreements')) return FileText;
  if (clean.includes('/pms/action-plans')) return ClipboardList;
  if (clean.includes('/pms/measure-actuals')) return Activity;
  if (clean.includes('/pms/progress-reports')) return BarChart3;
  if (clean.includes('/pms/reviews')) return ClipboardCheck;
  if (clean.includes('/pms/rating-scales')) return Scale;
  if (clean.includes('/pms/monitoring-setup')) return Sliders;
  if (clean.includes('/pms/teams')) return Users;
  if (clean.startsWith('/pms')) return Gauge;

  // HR icons
  if (clean.includes('/hr/employees')) return Users;
  if (clean.includes('/hr/org-structures')) return Network;
  if (clean.includes('/hr/calendar')) return Calendar;
  if (clean.includes('/hr/attendance')) return Clock;
  if (clean.includes('/hr/leave')) return Calendar;
  if (clean.startsWith('/hr')) return Users;

  // Procurement / Inventory
  if (clean.startsWith('/procurement')) return ShoppingCart;
  if (clean.startsWith('/inventory')) return Box;

  return LifeBuoy;
}

export function registerRoutePageIcon(path: string, icon: Component) {
  const clean = (path || '').split('?')[0].split('#')[0];
  if (clean && icon) {
    syncedRouteIconMap.set(clean, icon);
  }
}

export function resolvePageIcon(rawPath: string): Component {
  const clean = (rawPath || '').split('?')[0].split('#')[0];
  if (syncedRouteIconMap.has(clean)) {
    return syncedRouteIconMap.get(clean)!;
  }
  // Match parent route prefix (e.g. /pms/periods/12/edit -> /pms/periods)
  let bestKey = '';
  for (const key of syncedRouteIconMap.keys()) {
    if (key.length > bestKey.length && clean.startsWith(key)) {
      bestKey = key;
    }
  }
  if (bestKey) {
    return syncedRouteIconMap.get(bestKey)!;
  }
  return resolveFallbackPageIcon(clean);
}

export function resolveHelpContext(rawPath: string): ResolvedHelpContext {
  const clean = (rawPath || '/').split('?')[0].split('#')[0] || '/';
  if (clean === '/' || clean === '/home') {
    return { title: 'Dashboard', path: clean, module: 'Haleta ERP', icon: LayoutDashboard };
  }
  if (clean.startsWith('/help')) {
    return { title: 'Help Center', path: '/help', module: 'Help Center', icon: HelpCircle };
  }

  const catalogMatch = findCatalogItemByPath(clean);
  if (catalogMatch) {
    return {
      title: catalogMatch.label,
      path: clean,
      module: catalogMatch.module || resolveModuleName(clean),
      icon: resolvePageIcon(clean)
    };
  }

  const segments = clean.split('/').filter(Boolean);
  const meaningful = segments.filter((s) => !/^\d+$/.test(s));
  const last = meaningful[meaningful.length - 1] || '';
  const prev = meaningful[meaningful.length - 2] || '';

  let title = 'Workspace Guide';
  if (last === 'create' && prev) {
    title = `Create ${titleCaseSegment(prev).replace(/s$/, '')}`;
  } else if (last === 'edit' && prev) {
    title = `Edit ${titleCaseSegment(prev).replace(/s$/, '')}`;
  } else if (last) {
    title = titleCaseSegment(last);
  }

  return {
    title,
    path: clean,
    module: resolveModuleName(clean),
    icon: resolvePageIcon(clean)
  };
}

export function useHelpCenter() {
  const openHelpDrawer = (override?: HelpContextOverride) => {
    const resolved = resolveHelpContext(
      override?.path ?? (typeof window !== 'undefined' ? window.location.pathname : '/help')
    );
    helpContextTitle.value = override?.title?.trim() || resolved.title;
    helpContextPath.value = resolved.path;
    helpContextModule.value = override?.module?.trim() || resolved.module;
    helpContextIcon.value = override?.icon || resolved.icon;
    isHelpDrawerOpen.value = true;
  };

  const closeHelpDrawer = () => {
    isHelpDrawerOpen.value = false;
  };

  return {
    isHelpDrawerOpen,
    helpContextTitle,
    helpContextPath,
    helpContextModule,
    helpContextIcon,
    openHelpDrawer,
    closeHelpDrawer,
    resolveHelpContext,
    registerRoutePageIcon
  };
}
