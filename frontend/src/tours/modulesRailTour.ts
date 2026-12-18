import type { TourDefinition } from './tourTypes';

const WORKSPACE_ROUTE = /^\/(?!$|supplier-portal(?:\/|$)|procurement\/supplier-portal(?:\/|$))/;

/**
 * First-run update guide introducing the compact default-hidden Modules Sidebar.
 */
export const modulesRailTour: TourDefinition = {
  id: 'haleta-modules-rail-update-v1',
  name: 'Modules Navigation Update',
  autoStartRoute: WORKSPACE_ROUTE,
  steps: [
    {
      id: 'modules-rail-expand',
      route: WORKSPACE_ROUTE,
      selector: '[data-tour="modules-rail-expand"]',
      title: 'New: Compact Modules Sidebar',
      body: 'The modules sidebar now starts hidden by default to give your workspace more room. Click this top module icon to expand it.',
      advanceOn: 'click',
      interaction: 'click',
      placement: 'right',
      padding: 6
    },
    {
      id: 'modules-rail-list',
      route: WORKSPACE_ROUTE,
      selector: '[data-tour="modules-rail-list"]',
      title: 'Quickly switch between modules',
      body: 'Click any module icon here—Inventory, Procurement, Human Resources, Performance, or Company Setup—to switch workspaces and resume right where you left off.',
      interaction: 'none',
      placement: 'right',
      nextLabel: 'Next',
      padding: 8
    },
    {
      id: 'modules-rail-collapse',
      route: WORKSPACE_ROUTE,
      selector: '[data-tour="modules-rail-collapse"]',
      title: 'Collapse modules when done',
      body: 'Click the arrow icon at the top to hide the modules sidebar again and finish this update guide.',
      advanceOn: 'click',
      interaction: 'click',
      placement: 'right',
      padding: 6
    }
  ]
};
