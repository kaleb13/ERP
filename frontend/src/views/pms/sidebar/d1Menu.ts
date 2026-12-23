import type { PmsSidebarItem } from './types';

/**
 * Designer 1 (Endris Mussa) — Group 1: Setup, Strategy & Governance
 * Keep isolated in this file until the team lead merges the unified PMS sidebar.
 * Schema: PMS/Designer 1 - hr_pms-v9.sql (42 tables across 4 groups / 14 pages).
 */
export const pmsD1Menu: PmsSidebarItem[] = [
  { isDivider: true, label: 'Designer 1' },

  { isHeader: true, label: 'Framework & Setup' },
  { to: '/pms/frameworks', label: 'Frameworks', icon: 'Layers' },
  { to: '/pms/framework-setup', label: 'Framework Setup', icon: 'Settings' },
  { to: '/pms/mandates', label: 'Mandates', icon: 'ShieldCheck' },
  { to: '/pms/readiness', label: 'Readiness', icon: 'CheckSquare' },

  { isHeader: true, label: 'Strategy' },
  { to: '/pms/strategic-plans', label: 'Strategic Plans', icon: 'FolderTree' },
  { to: '/pms/strategy-map', label: 'Strategy Map', icon: 'Network' },
  { to: '/pms/cascade-assignments', label: 'Cascading', icon: 'GitBranch' },

  { isHeader: true, label: 'Measures & Initiatives' },
  { to: '/pms/measures', label: 'Measure Dictionary', icon: 'BarChart3' },
  { to: '/pms/objective-measures', label: 'Objective Targets', icon: 'Target' },
  { to: '/pms/initiatives', label: 'Initiatives', icon: 'Briefcase' },

  { isHeader: true, label: 'Governance' },
  { to: '/pms/integrity-checks', label: 'Integrity Checks', icon: 'AlertCircle' },
  { to: '/pms/compliance-cases', label: 'Compliance Cases', icon: 'ClipboardCheck' },
  { to: '/pms/integrations', label: 'Integrations', icon: 'Send' },
  { to: '/pms/legacy-import', label: 'Legacy Import', icon: 'Database' }
];
