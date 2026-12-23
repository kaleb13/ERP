export interface PmsSidebarItem {
  /** Renders a section header label inside the active designer block. */
  isHeader?: boolean;
  /** Renders a horizontal divider line separating temporary per-designer blocks. */
  isDivider?: boolean;
  /** Optional collapsible group container. */
  isGroup?: boolean;
  label: string;
  to?: string;
  icon?: string;
  children?: PmsSidebarItem[];
}
