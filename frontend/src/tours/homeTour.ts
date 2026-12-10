import type { TourDefinition } from './tourTypes';

const HOME = '/';

/**
 * First-run Home Portal intro: 5 concise steps introducing Haleta ERP navigation and tools.
 */
export const homeTour: TourDefinition = {
  id: 'haleta-home-intro',
  name: 'Haleta ERP Overview',
  autoStartRoute: HOME,
  steps: [
    {
      id: 'home-welcome',
      route: HOME,
      title: 'Welcome to Haleta ERP',
      body: 'Haleta ERP brings your core business workflows together—covering Procurement, Inventory, and Human Resources in one workspace.',
      bullets: [
        'Each subscribed card opens a full operational module',
        'Key create flows include guided step-by-step walkthroughs on first visit',
        'Replay any page guide anytime from your profile menu'
      ],
      nextLabel: 'Start tour'
    },
    {
      id: 'home-search',
      route: HOME,
      selector: '[data-tour="home-search"]',
      title: 'Find any module or page',
      body: 'Type any module or page name here to filter the portal or jump straight to a specific workflow.',
      placement: 'bottom',
      interaction: 'none',
      padding: 6
    },
    {
      id: 'home-tabs',
      route: HOME,
      selector: '[data-tour="home-tabs"]',
      title: 'See what is active',
      body: 'Use these tabs to switch between All modules, active Subscribed workspaces, and available add-ons.',
      placement: 'bottom',
      interaction: 'none',
      padding: 6
    },
    {
      id: 'home-modules',
      route: HOME,
      selector: '[data-tour="home-modules"]',
      title: 'Open an operational module',
      body: 'Select any Subscribed module—such as Procurement, Inventory, or Human Resources—to manage daily records and approvals.',
      placement: 'top',
      interaction: 'none',
      padding: 8
    },
    {
      id: 'home-topbar-tools',
      route: HOME,
      selector: '[data-tour="home-topbar-tools"]',
      title: 'Alerts, theme & Guided Tour',
      body: 'View notifications, toggle Dark Mode or Fullscreen, and open your profile menu to restart any page’s Guided Tour.',
      placement: 'bottom',
      interaction: 'none',
      nextLabel: 'Get started',
      padding: 6
    }
  ]
};
