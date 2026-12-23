import type { PmsSidebarItem } from './types';

/**
 * Designer 3 — Group 3: Evaluation & Outcomes (Scoring rules, Appraisals, Appeals)
 * Keep isolated in this file until the team lead merges the unified PMS sidebar.
 */
export const pmsD3Menu: PmsSidebarItem[] = [
  { isDivider: true, label: 'Designer 3' },

  { isHeader: true, label: 'Scoring & Evaluation' },
  { to: '/pms/rating-scales', label: 'Rating Scales', icon: 'Scale' },
  { to: '/pms/rating-level-sets', label: 'Rating Level Sets', icon: 'Award' },
  { to: '/pms/criteria-sets', label: 'Criteria Sets', icon: 'ClipboardCheck' },
  { to: '/pms/evaluation-schemes', label: 'Evaluation Schemes', icon: 'Sliders' },

  { isHeader: true, label: 'Outcomes' },
  { to: '/pms/outcome-rules', label: 'Outcome Rules', icon: 'ShieldCheck' }
];
