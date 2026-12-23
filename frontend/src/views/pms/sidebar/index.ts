import { pmsD1Menu } from './d1Menu';
import { pmsD2Menu } from './d2Menu';
import { pmsD3Menu } from './d3Menu';
import type { PmsSidebarItem } from './types';

export type { PmsSidebarItem } from './types';

/**
 * Temporary conflict-free PMS sidebar composition.
 * Each designer edits ONLY their own file (d1Menu.ts / d2Menu.ts / d3Menu.ts)
 * until the team lead replaces this with the unified IA sidebar.
 */
export const pmsSidebarMenu: PmsSidebarItem[] = [
  ...pmsD1Menu,
  ...pmsD2Menu,
  ...pmsD3Menu
];
