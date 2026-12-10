import type { TourDefinition } from './tourTypes';

const LIST = '/procurement/plans';
const CREATE = '/procurement/plans/create';

/**
 * First-run Procurement Plan creation flow (straight to the Create workflow, no basic table/KPI fluff).
 */
export const procurementPlanTour: TourDefinition = {
  id: 'procurement-plan-first-plan',
  name: 'Create Procurement Plan',
  autoStartRoute: LIST,
  steps: [
    {
      id: 'create-button',
      route: LIST,
      selector: '[data-tour="plans-create-btn"]',
      title: 'Start a new Procurement Plan',
      body: 'Click Create Procurement Plan to open the Quick Create dialog and start your first buying plan.',
      advanceOn: 'click',
      interaction: 'click',
      placement: 'bottom',
      padding: 6
    },
    {
      id: 'quick-form',
      route: LIST,
      selector: '.quick-modal-card .quick-form-body',
      title: 'Enter required plan details',
      body: 'Fill in Plan Name and Period Start (required), plus Period Type and Fiscal Year for the buying window.',
      bullets: [
        'Plan Name and Period Start are required to create or expand',
        'Quick Create saves a basic header; expand to add line items and budget checks'
      ],
      interaction: 'input',
      placement: 'right',
      closeSelectorOnBack: '.quick-modal-card .btn-close-modal',
      padding: 8
    },
    {
      id: 'expand-form',
      route: LIST,
      selector: '.quick-modal-card .footer-left button',
      title: 'Open the full plan form',
      body: 'Click Expand Full Form to link an Accounting Budget and add Planned Items.',
      advanceOn: 'click',
      interaction: 'click',
      placement: 'top',
      padding: 6
    },
    {
      id: 'master-details',
      route: CREATE,
      selector: '[data-tour="plan-master"]',
      title: 'Complete master parameters',
      body: 'Verify Plan Name, Owning Entity, Fiscal Year, and Effective Period. Linking an Accounting Budget enables live ceiling warnings.',
      bullets: [
        'Asterisk (*) marks required header fields',
        'Accounting Budget checks total planned spend automatically'
      ],
      interaction: 'input',
      placement: 'bottom',
      backTo: 'create-button'
    },
    {
      id: 'items-tab',
      route: CREATE,
      selector: '[data-tour="plan-tabs"] button[role="tab"]:nth-of-type(2)',
      title: 'Switch to Planned Items',
      body: 'Click the Planned Items tab to specify the products or services included in this plan.',
      advanceOn: 'click',
      interaction: 'click',
      placement: 'bottom',
      padding: 6
    },
    {
      id: 'pull-needs',
      route: CREATE,
      selector: '[data-tour="plan-pull-needs"]',
      title: 'Pull from Planning Needs',
      body: 'Click Pull from Planning Needs later when departments have approved annual needs—it imports products, quantities, and estimates automatically.',
      interaction: 'none',
      placement: 'bottom',
      padding: 6
    },
    {
      id: 'items-table',
      route: CREATE,
      selector: '[data-tour="plan-lines"]',
      title: 'Add at least one Planned Item',
      body: 'Fill in Item / Product, Category, Planned Qty, and Est. Unit Price for each line, or click + Add Row below the table to add more.',
      bullets: [
        'At least one item is needed before submitting the plan',
        'Use the row expand icon for delivery dates, location, and budget line'
      ],
      interaction: 'input',
      placement: 'top'
    },
    {
      id: 'submit',
      route: CREATE,
      selector: '[data-tour="plan-submit"]',
      title: 'Submit for approval',
      body: 'When ready, click Submit to send the procurement plan for approval—or use the \u22ee menu to Save as Draft.',
      interaction: 'none',
      placement: 'bottom',
      nextLabel: 'Finish guide',
      padding: 6
    }
  ]
};
