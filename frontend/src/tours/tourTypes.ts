export type TourPlacement = 'auto' | 'top' | 'bottom' | 'left' | 'right';

export interface TourStep {
  /** Unique step id inside its tour (used by `backTo`). */
  id: string;
  /** Page where this step is valid (exact path string or RegExp). Step is hidden on other pages. */
  route?: string | RegExp;
  /** CSS selector of the element to spotlight. Omit for a centered welcome / wrap-up card. */
  selector?: string;
  title: string;
  body: string;
  /** Optional short checklist rendered under the body. */
  bullets?: string[];
  placement?: TourPlacement;
  /**
   * Interaction allowed inside the spotlight cutout:
   * - 'none' (default): read-only highlight; clicks inside cutout are blocked.
   * - 'click': user must click the highlighted control to advance.
   * - 'input': user can type/select inside the highlighted form or table; outside clicks remain blocked.
   */
  interaction?: 'none' | 'click' | 'input';
  /** When 'click', the user must click the highlighted element to continue (real action, no Next button). */
  advanceOn?: 'click';
  /** Primary button label (defaults to "Next"). */
  nextLabel?: string;
  /** Step id to jump to when pressing Back (used after a page navigation). */
  backTo?: string;
  /** Optional control selector to click when stepping Back from this step (e.g. closing an open modal). */
  closeSelectorOnBack?: string;
  /** Spotlight padding around the target in px (default 8). */
  padding?: number;
}

export interface TourDefinition {
  id: string;
  name: string;
  /** Exact route path or pattern that auto-starts this tour on the user's first visit. */
  autoStartRoute: string | RegExp;
  steps: TourStep[];
}
