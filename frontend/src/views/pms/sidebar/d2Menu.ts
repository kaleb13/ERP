import type { PmsSidebarItem } from './types';

/**
 * Designer 2 (Kaleb Tesfaye) — Group 2: Plan, Execute & Monitor
 * Keep isolated in this file until the team lead merges the unified PMS sidebar.
 * Schema: PMS/Designer 2 - hr_pms-v9.sql (36 tables across 4 groups / 12 pages).
 */
export const pmsD2Menu: PmsSidebarItem[] = [
  { isDivider: true, label: 'Designer 2' },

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
];
