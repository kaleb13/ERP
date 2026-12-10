import type { TourDefinition } from './tourTypes';

const LIST = '/procurement/rfqs';
const CREATE = '/procurement/rfqs/create';

/**
 * First-run RFQs & Tenders creation guide: Create CTA -> Core Method & Rules -> Lines -> Suppliers -> Criteria Defaults -> Issue.
 */
export const rfqTour: TourDefinition = {
  id: 'rfq-tender-first-create',
  name: 'Create RFQ / Tender',
  autoStartRoute: LIST,
  steps: [
    {
      id: 'rfq-create-btn',
      route: LIST,
      selector: '[data-tour="rfqs-create-btn"]',
      title: 'Start a new RFQ or Tender',
      body: 'Click Create RFQ / Tender to set up a competitive sourcing event, invite suppliers, and define evaluation rules.',
      advanceOn: 'click',
      interaction: 'click',
      placement: 'bottom',
      padding: 6
    },
    {
      id: 'rfq-core-details',
      route: CREATE,
      selector: '[data-tour="rfq-core-details"]',
      title: 'Method, Dates & Bidding Rules',
      body: 'Fill in Sourcing Title, Purchase Method, Procurement Category, Closing Date & Time, and Minimum Quotations.',
      bullets: [
        'Selecting Open or Restricted Tender unlocks Sealed Bid, Two-Envelope & Bid Bond settings below',
        'Link a Demand Consolidation worksheet if sourcing from consolidated requests'
      ],
      interaction: 'input',
      placement: 'bottom',
      backTo: 'rfq-create-btn'
    },
    {
      id: 'rfq-lines-tab',
      route: CREATE,
      selector: '[data-tour="rfq-tabs"] button[role="tab"]:nth-of-type(2)',
      title: 'Define sourcing lines',
      body: 'Click the RFQ Lines tab to add the products or services suppliers will bid on.',
      advanceOn: 'click',
      interaction: 'click',
      placement: 'bottom',
      padding: 6
    },
    {
      id: 'rfq-lines-table',
      route: CREATE,
      selector: '[data-tour="rfq-lines"]',
      title: 'Add items & internal estimates',
      body: 'Specify each line’s item, quantity, and estimated unit price. Internal estimates check purchase thresholds and stay hidden from suppliers.',
      bullets: [
        'Click + Add Row below the table for multiple line items',
        'Expand a row for technical specifications or to link a Procurement Plan line'
      ],
      interaction: 'input',
      placement: 'top'
    },
    {
      id: 'rfq-suppliers-tab',
      route: CREATE,
      selector: '[data-tour="rfq-tabs"] button[role="tab"]:nth-of-type(3)',
      title: 'Invite qualified suppliers',
      body: 'Click the RFQ Suppliers tab to select which qualified suppliers receive invitations.',
      advanceOn: 'click',
      interaction: 'click',
      placement: 'bottom',
      padding: 6
    },
    {
      id: 'rfq-suppliers-table',
      route: CREATE,
      selector: '[data-tour="rfq-suppliers"]',
      title: 'Meet minimum quotation rules',
      body: 'Pick qualified suppliers and an invitation method. Ensure invited suppliers meet your Minimum Quotations target (unless Public Tender Notice is enabled).',
      interaction: 'input',
      placement: 'top'
    },
    {
      id: 'rfq-rubric-tab',
      route: CREATE,
      selector: '[data-tour="rfq-tabs"] button[role="tab"]:nth-of-type(4)',
      title: 'Set Evaluation Criteria',
      body: 'Click Evaluation Criteria to configure how bids will be scored.',
      advanceOn: 'click',
      interaction: 'click',
      placement: 'bottom',
      padding: 6
    },
    {
      id: 'rfq-rubric-defaults',
      route: CREATE,
      selector: '[data-tour="rfq-load-defaults"]',
      title: 'Load Category Defaults in one click',
      body: 'Click Load Category Defaults to apply your organization’s standard criteria and weights. Weights must total 100% before issuing.',
      bullets: [
        'Also check Required Documents (Tab 5) & Publications (Tab 6) before issuing'
      ],
      interaction: 'none',
      placement: 'bottom',
      padding: 6
    },
    {
      id: 'rfq-issue-btn',
      route: CREATE,
      selector: '[data-tour="rfq-submit"]',
      title: 'Issue or Save as Draft',
      body: 'Click Issue RFQ / Issue Tender to publish and dispatch invitations—or use the \u22ee menu to Save as Draft.',
      interaction: 'none',
      placement: 'bottom',
      nextLabel: 'Finish guide',
      padding: 6
    }
  ]
};
