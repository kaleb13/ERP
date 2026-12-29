import type { BadgeColor } from '../components/common/ui/BaseBadge.vue';
import { purchaseRequisitionsStore } from '../views/procurement/purchaseRequisitionData';
import { procurementPlansStore } from '../views/procurement/procurementPlanData';
import { rfqsStore } from '../views/procurement/sourcingData';
import { purchaseOrdersStore } from '../views/procurement/purchaseOrderData';
import { suppliersStore } from '../views/procurement/supplierData';
import { scorecardsStore } from '../views/pms/scorecardData';
import { staffList } from '../views/hr/leaveEncashmentData';
import { allocationsData } from '../views/hr/leaveAllocationData';
import { overtimeRequestsData } from '../views/hr/overtimeData';
import { separationsData } from '../views/hr/separationData';

export type SearchModuleId =
  | 'platform'
  | 'company-setup'
  | 'inventory'
  | 'procurement'
  | 'hr'
  | 'pms'
  | 'help'
  | 'suite';

export type SearchCommandId =
  | 'set-theme-dark'
  | 'set-theme-light'
  | 'set-theme-system'
  | 'toggle-calendar'
  | 'toggle-locale'
  | 'toggle-sidebar';

export interface GlobalSearchItem {
  id: string;
  label: string;
  module: string;
  moduleId: SearchModuleId;
  section: string;
  to: string;
  kind: 'module' | 'page' | 'create' | 'command' | 'record' | 'draft';
  subscribed: boolean;
  keywords?: string;
  commandId?: SearchCommandId;
  recordCode?: string;
  draftId?: string;
}

export const MODULE_BADGE_COLORS: Record<SearchModuleId, BadgeColor> = {
  platform: 'blue',
  'company-setup': 'primary',
  inventory: 'primary',
  procurement: 'success',
  hr: 'purple',
  pms: 'warning',
  help: 'blue',
  suite: 'gray'
};

export const GLOBAL_SEARCH_CATALOG: GlobalSearchItem[] = [
  // ── Platform & Modules ──────────────────────────────────────────────────────
  {
    id: 'mod-home',
    label: 'Home Portal',
    module: 'Platform',
    moduleId: 'platform',
    section: 'Workspace Hub',
    to: '/',
    kind: 'module',
    subscribed: true,
    keywords: 'dashboard modules start portal'
  },
  {
    id: 'mod-inventory',
    label: 'Inventory',
    module: 'Inventory',
    moduleId: 'inventory',
    section: 'Module Workspace',
    to: '/inventory/stock-summary',
    kind: 'module',
    subscribed: true,
    keywords: 'warehouse stock balances storage'
  },
  {
    id: 'mod-procurement',
    label: 'Procurement',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Module Workspace',
    to: '/procurement/dashboard',
    kind: 'module',
    subscribed: true,
    keywords: 'purchasing sourcing suppliers tenders requisitions plans dashboard'
  },
  {
    id: 'proc-dashboard',
    label: 'Dashboard',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Overview',
    to: '/procurement/dashboard',
    kind: 'page',
    subscribed: true,
    keywords: 'procurement dashboard spend velocity category spend pipeline needs attention overview kpi'
  },
  {
    id: 'mod-hr',
    label: 'Human Resources',
    module: 'Human Resources',
    moduleId: 'hr',
    section: 'Module Workspace',
    to: '/hr/employees',
    kind: 'module',
    subscribed: true,
    keywords: 'hr workforce staff employees leave attendance'
  },
  {
    id: 'mod-pms',
    label: 'Performance Management',
    module: 'Performance Management',
    moduleId: 'pms',
    section: 'Module Workspace',
    to: '/pms/periods',
    kind: 'module',
    subscribed: true,
    keywords: 'pms bsc scorecard periods action plans reviews feedback kpi'
  },
  {
    id: 'pms-periods',
    label: 'Performance Periods',
    module: 'Performance Management',
    moduleId: 'pms',
    section: 'Planning & Cascading',
    to: '/pms/periods',
    kind: 'page',
    subscribed: true,
    keywords: 'pms performance periods fiscal year half year quarter planning evaluation window'
  },
  {
    id: 'pms-periods-create',
    label: 'Create Period',
    module: 'Performance Management',
    moduleId: 'pms',
    section: 'Planning & Cascading',
    to: '/pms/periods/create',
    kind: 'create',
    subscribed: true,
    keywords: 'new performance period fiscal year cycle'
  },
  {
    id: 'pms-scorecards',
    label: 'Scorecards',
    module: 'Performance Management',
    moduleId: 'pms',
    section: 'Planning & Cascading',
    to: '/pms/scorecards',
    kind: 'page',
    subscribed: true,
    keywords: 'pms bsc scorecard perspectives objectives measures targets cascading approval'
  },
  {
    id: 'pms-scorecards-create',
    label: 'Create Scorecard',
    module: 'Performance Management',
    moduleId: 'pms',
    section: 'Planning & Cascading',
    to: '/pms/scorecards/create',
    kind: 'create',
    subscribed: true,
    keywords: 'new scorecard cascade plan objectives kpi measures'
  },
  {
    id: 'pms-agreements',
    label: 'Performance Agreements',
    module: 'Performance Management',
    moduleId: 'pms',
    section: 'Planning & Cascading',
    to: '/pms/agreements',
    kind: 'page',
    subscribed: true,
    keywords: 'pms performance agreements contract sign bilateral commitment supervisor employee'
  },
  {
    id: 'pms-agreements-create',
    label: 'Create Agreement',
    module: 'Performance Management',
    moduleId: 'pms',
    section: 'Planning & Cascading',
    to: '/pms/agreements/create',
    kind: 'create',
    subscribed: true,
    keywords: 'new performance agreement contract offer commitment'
  },
  {
    id: 'pms-action-plans',
    label: 'Action Plans',
    module: 'Performance Management',
    moduleId: 'pms',
    section: 'Execution & Reporting',
    to: '/pms/action-plans',
    kind: 'page',
    subscribed: true,
    keywords: 'pms action plans activities raci quarter month week day targets problems solutions'
  },
  {
    id: 'pms-action-plans-create',
    label: 'Create Activity',
    module: 'Performance Management',
    moduleId: 'pms',
    section: 'Execution & Reporting',
    to: '/pms/action-plans/create',
    kind: 'create',
    subscribed: true,
    keywords: 'new action plan activity raci assignment bucket schedule'
  },
  {
    id: 'pms-measure-actuals',
    label: 'Measure Results',
    module: 'Performance Management',
    moduleId: 'pms',
    section: 'Execution & Reporting',
    to: '/pms/measure-actuals',
    kind: 'page',
    subscribed: true,
    keywords: 'pms measure results actuals readings kpi assurance status band sign-off'
  },
  {
    id: 'pms-measure-actuals-create',
    label: 'Create Result',
    module: 'Performance Management',
    moduleId: 'pms',
    section: 'Execution & Reporting',
    to: '/pms/measure-actuals/create',
    kind: 'create',
    subscribed: true,
    keywords: 'new measure result actual reading indicator sign-off'
  },
  {
    id: 'pms-progress-reports',
    label: 'Progress Reports',
    module: 'Performance Management',
    moduleId: 'pms',
    section: 'Execution & Reporting',
    to: '/pms/progress-reports',
    kind: 'page',
    subscribed: true,
    keywords: 'pms progress report weekly monthly integrated consolidation sources sign-off'
  },
  {
    id: 'pms-progress-reports-create',
    label: 'Create Report',
    module: 'Performance Management',
    moduleId: 'pms',
    section: 'Execution & Reporting',
    to: '/pms/progress-reports/create',
    kind: 'create',
    subscribed: true,
    keywords: 'new progress report periodic ad-hoc integrated summary'
  },
  {
    id: 'pms-reviews',
    label: 'Performance Reviews',
    module: 'Performance Management',
    moduleId: 'pms',
    section: 'Monitoring & Review',
    to: '/pms/reviews',
    kind: 'page',
    subscribed: true,
    keywords: 'pms review sitting minutes attendees employee rating action carryover'
  },
  {
    id: 'pms-reviews-create',
    label: 'Create Review',
    module: 'Performance Management',
    moduleId: 'pms',
    section: 'Monitoring & Review',
    to: '/pms/reviews/create',
    kind: 'create',
    subscribed: true,
    keywords: 'schedule performance review team unit committee stakeholder minutes'
  },
  {
    id: 'pms-monthly-results',
    label: 'Monthly Results',
    module: 'Performance Management',
    moduleId: 'pms',
    section: 'Monitoring & Review',
    to: '/pms/monthly-results',
    kind: 'page',
    subscribed: true,
    keywords: 'pms monthly result employee score trend ranking unit confirmation'
  },
  {
    id: 'pms-monthly-results-create',
    label: 'Create Result',
    module: 'Performance Management',
    moduleId: 'pms',
    section: 'Monitoring & Review',
    to: '/pms/monthly-results/create',
    kind: 'create',
    subscribed: true,
    keywords: 'new monthly result score supervisor confirmation'
  },
  {
    id: 'pms-feedback',
    label: 'Performance Feedback',
    module: 'Performance Management',
    moduleId: 'pms',
    section: 'Monitoring & Review',
    to: '/pms/feedback',
    kind: 'page',
    subscribed: true,
    keywords: 'feedback praise coaching corrective request recipients read receipt'
  },
  {
    id: 'pms-feedback-create',
    label: 'Create Feedback',
    module: 'Performance Management',
    moduleId: 'pms',
    section: 'Monitoring & Review',
    to: '/pms/feedback/create',
    kind: 'create',
    subscribed: true,
    keywords: 'new performance feedback praise coaching corrective request'
  },
  {
    id: 'pms-teams',
    label: 'Performance Teams',
    module: 'Performance Management',
    moduleId: 'pms',
    section: 'Monitoring Setup & Groups',
    to: '/pms/teams',
    kind: 'page',
    subscribed: true,
    keywords: 'performance teams peer 1-to-5 squad shift crew quality circle members'
  },
  {
    id: 'pms-teams-create',
    label: 'Create Team',
    module: 'Performance Management',
    moduleId: 'pms',
    section: 'Monitoring Setup & Groups',
    to: '/pms/teams/create',
    kind: 'create',
    subscribed: true,
    keywords: 'new performance team roster leader member'
  },
  {
    id: 'pms-stakeholder-groups',
    label: 'Stakeholder Groups',
    module: 'Performance Management',
    moduleId: 'pms',
    section: 'Monitoring Setup & Groups',
    to: '/pms/stakeholder-groups',
    kind: 'page',
    subscribed: true,
    keywords: 'stakeholder groups citizen wing customer forum donor party external members'
  },
  {
    id: 'pms-stakeholder-groups-create',
    label: 'Create Group',
    module: 'Performance Management',
    moduleId: 'pms',
    section: 'Monitoring Setup & Groups',
    to: '/pms/stakeholder-groups/create',
    kind: 'create',
    subscribed: true,
    keywords: 'new stakeholder group external party chair member'
  },
  {
    id: 'pms-rating-scales',
    label: 'Rating Scales',
    module: 'Performance Management',
    moduleId: 'pms',
    section: 'Monitoring Setup & Groups',
    to: '/pms/rating-scales',
    kind: 'page',
    subscribed: true,
    keywords: 'rating scales points criteria survey impact achievement level'
  },
  {
    id: 'pms-rating-scales-create',
    label: 'Create Scale',
    module: 'Performance Management',
    moduleId: 'pms',
    section: 'Monitoring Setup & Groups',
    to: '/pms/rating-scales/create',
    kind: 'create',
    subscribed: true,
    keywords: 'new rating scale point value score percent'
  },
  {
    id: 'pms-rating-level-sets',
    label: 'Rating Level Sets',
    module: 'Performance Management',
    moduleId: 'pms',
    section: 'Monitoring Setup & Groups',
    to: '/pms/rating-level-sets',
    kind: 'page',
    subscribed: true,
    keywords: 'rating level sets bands guide percent min score reward underperformance'
  },
  {
    id: 'pms-rating-level-sets-create',
    label: 'Create Level Set',
    module: 'Performance Management',
    moduleId: 'pms',
    section: 'Monitoring Setup & Groups',
    to: '/pms/rating-level-sets/create',
    kind: 'create',
    subscribed: true,
    keywords: 'new rating level set band score'
  },
  {
    id: 'pms-criteria-sets',
    label: 'Criteria Sets',
    module: 'Performance Management',
    moduleId: 'pms',
    section: 'Monitoring Setup & Groups',
    to: '/pms/criteria-sets',
    kind: 'page',
    subscribed: true,
    keywords: 'evaluation criteria sets behaviour leadership stakeholder survey competencies leaf weight'
  },
  {
    id: 'pms-criteria-sets-create',
    label: 'Create Criteria Set',
    module: 'Performance Management',
    moduleId: 'pms',
    section: 'Monitoring Setup & Groups',
    to: '/pms/criteria-sets/create',
    kind: 'create',
    subscribed: true,
    keywords: 'new evaluation criteria set criterion competency weight'
  },
  {
    id: 'pms-evaluation-schemes',
    label: 'Evaluation Schemes',
    module: 'Performance Management',
    moduleId: 'pms',
    section: 'Monitoring Setup & Groups',
    to: '/pms/evaluation-schemes',
    kind: 'page',
    subscribed: true,
    keywords: 'evaluation schemes components plan achievement 360 peer anonymous effective share'
  },
  {
    id: 'pms-evaluation-schemes-create',
    label: 'Create Evaluation Scheme',
    module: 'Performance Management',
    moduleId: 'pms',
    section: 'Monitoring Setup & Groups',
    to: '/pms/evaluation-schemes/create',
    kind: 'create',
    subscribed: true,
    keywords: 'new evaluation scheme component rater weight block'
  },
  {
    id: 'pms-surveys',
    label: 'Performance Surveys',
    module: 'Performance Management',
    moduleId: 'pms',
    section: 'Evaluation',
    to: '/pms/surveys',
    kind: 'page',
    subscribed: true,
    keywords: 'performance surveys citizen wing customer satisfaction anonymous responses rubric answers'
  },
  {
    id: 'pms-surveys-create',
    label: 'Create Survey',
    module: 'Performance Management',
    moduleId: 'pms',
    section: 'Evaluation',
    to: '/pms/surveys/create',
    kind: 'create',
    subscribed: true,
    keywords: 'new performance survey citizen customer stakeholder questionnaire'
  },
  {
    id: 'pms-evaluation-exceptions',
    label: 'Evaluation Exceptions',
    module: 'Performance Management',
    moduleId: 'pms',
    section: 'Evaluation',
    to: '/pms/evaluation-exceptions',
    kind: 'page',
    subscribed: true,
    keywords: 'evaluation exceptions special cases maternity leave transfer extension requests late deadline'
  },
  {
    id: 'pms-special-cases-create',
    label: 'Create Special Case',
    module: 'Performance Management',
    moduleId: 'pms',
    section: 'Evaluation',
    to: '/pms/evaluation-exceptions/special-cases/create',
    kind: 'create',
    subscribed: true,
    keywords: 'new special case maternity illness probation transfer carry forward'
  },
  {
    id: 'pms-scorecard-evaluations',
    label: 'Scorecard Evaluations',
    module: 'Performance Management',
    moduleId: 'pms',
    section: 'Evaluation',
    to: '/pms/scorecard-evaluations',
    kind: 'page',
    subscribed: true,
    keywords: 'scorecard evaluations measured results panel grading activities scheme mix verification'
  },
  {
    id: 'pms-scorecard-evaluations-create',
    label: 'Create Scorecard Evaluation',
    module: 'Performance Management',
    moduleId: 'pms',
    section: 'Evaluation',
    to: '/pms/scorecard-evaluations/create',
    kind: 'create',
    subscribed: true,
    keywords: 'compute scorecard evaluation result window'
  },
  {
    id: 'pms-calibrations',
    label: 'Calibration',
    module: 'Performance Management',
    moduleId: 'pms',
    section: 'Evaluation',
    to: '/pms/calibrations',
    kind: 'page',
    subscribed: true,
    keywords: 'appraisal calibration bell curve distribution guide spread ceiling justification release'
  },
  {
    id: 'pms-appraisals',
    label: 'Appraisals',
    module: 'Performance Management',
    moduleId: 'pms',
    section: 'Evaluation',
    to: '/pms/appraisals',
    kind: 'page',
    subscribed: true,
    keywords: 'employee appraisals components criteria ratings strengths gaps findings signatures disputed'
  },
  {
    id: 'pms-appraisals-create',
    label: 'Create Appraisal',
    module: 'Performance Management',
    moduleId: 'pms',
    section: 'Evaluation',
    to: '/pms/appraisals/create',
    kind: 'create',
    subscribed: true,
    keywords: 'new employee unit leader appraisal period evaluation'
  },
  {
    id: 'pms-annual-summaries',
    label: 'Annual Summaries',
    module: 'Performance Management',
    moduleId: 'pms',
    section: 'Evaluation',
    to: '/pms/annual-summaries',
    kind: 'page',
    subscribed: true,
    keywords: 'annual appraisal summaries year rollup half-year child periods bilateral signatures'
  },
  {
    id: 'pms-outcome-rules',
    label: 'Outcome Rules',
    module: 'Performance Management',
    moduleId: 'pms',
    section: 'Monitoring Setup & Groups',
    to: '/pms/outcome-rules',
    kind: 'page',
    subscribed: true,
    keywords: 'outcome rules consequences pip demotion dismissal top performers appeal ladder stages'
  },
  {
    id: 'pms-outcome-rules-create',
    label: 'Create Outcome Rules',
    module: 'Performance Management',
    moduleId: 'pms',
    section: 'Monitoring Setup & Groups',
    to: '/pms/outcome-rules/create',
    kind: 'create',
    subscribed: true,
    keywords: 'new outcome rules consequence rule top performer appeal stage ladder'
  },
  {
    id: 'pms-monitoring-setup',
    label: 'Monitoring Setup',
    module: 'Performance Management',
    moduleId: 'pms',
    section: 'Monitoring Setup & Groups',
    to: '/pms/monitoring-setup',
    kind: 'page',
    subscribed: true,
    keywords: 'monitoring setup form templates scheme scopes'
  },
  {
    id: 'pms-form-template-create',
    label: 'Create Form Template',
    module: 'Performance Management',
    moduleId: 'pms',
    section: 'Monitoring Setup & Groups',
    to: '/pms/monitoring-setup/form-templates/create',
    kind: 'create',
    subscribed: true,
    keywords: 'new performance form template columns directive layout'
  },

  // ── Inventory Pages ─────────────────────────────────────────────────────────
  {
    id: 'inv-stock-summary',
    label: 'Stock Summary',
    module: 'Inventory',
    moduleId: 'inventory',
    section: 'Stock & Storage',
    to: '/inventory/stock-summary',
    kind: 'page',
    subscribed: true,
    keywords: 'stock levels ledger warehouse on hand inventory'
  },

  // ── Procurement Pages ───────────────────────────────────────────────────────
  {
    id: 'proc-plans',
    label: 'Procurement Plans',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Procurement Planning',
    to: '/procurement/plans',
    kind: 'page',
    subscribed: true,
    keywords: 'annual buying plan budget forecast version'
  },
  {
    id: 'proc-plans-create',
    label: 'Create Procurement Plan',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Procurement Planning',
    to: '/procurement/plans/create',
    kind: 'create',
    subscribed: true,
    keywords: 'new annual buying plan'
  },
  {
    id: 'proc-requisitions',
    label: 'Purchase Requisitions',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Requisitions & Demand',
    to: '/procurement/requisitions',
    kind: 'page',
    subscribed: true,
    keywords: 'pr request purchase need'
  },
  {
    id: 'proc-requisitions-create',
    label: 'Create Purchase Requisition',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Requisitions & Demand',
    to: '/procurement/requisitions/create',
    kind: 'create',
    subscribed: true,
    keywords: 'new pr purchase request'
  },
  {
    id: 'proc-demand-consolidation',
    label: 'Demand Consolidation',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Requisitions & Demand',
    to: '/procurement/demand-consolidation',
    kind: 'page',
    subscribed: true,
    keywords: 'worksheet consolidate pr lines demand'
  },
  {
    id: 'proc-demand-consolidation-create',
    label: 'Create Demand Consolidation',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Requisitions & Demand',
    to: '/procurement/demand-consolidation/create',
    kind: 'create',
    subscribed: true,
    keywords: 'new worksheet consolidate'
  },
  {
    id: 'proc-policy-exceptions',
    label: 'Policy Exceptions',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Requisitions & Demand',
    to: '/procurement/policy-exceptions',
    kind: 'page',
    subscribed: true,
    keywords: 'waiver compliance override threshold'
  },
  {
    id: 'proc-policy-exceptions-create',
    label: 'Create Policy Exception',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Requisitions & Demand',
    to: '/procurement/policy-exceptions/create',
    kind: 'create',
    subscribed: true,
    keywords: 'new waiver exception'
  },
  {
    id: 'proc-rfqs',
    label: 'RFQs & Tenders',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'RFQ, Tender & Award',
    to: '/procurement/rfqs',
    kind: 'page',
    subscribed: true,
    keywords: 'sourcing bid open restricted tender quote'
  },
  {
    id: 'proc-rfqs-create',
    label: 'Create RFQ / Tender',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'RFQ, Tender & Award',
    to: '/procurement/rfqs/create',
    kind: 'create',
    subscribed: true,
    keywords: 'new tender rfq sourcing event'
  },
  {
    id: 'proc-quotations',
    label: 'Supplier Quotations',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'RFQ, Tender & Award',
    to: '/procurement/quotations',
    kind: 'page',
    subscribed: true,
    keywords: 'bids quotes responses offers'
  },
  {
    id: 'proc-quotations-create',
    label: 'Create Supplier Quotation',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'RFQ, Tender & Award',
    to: '/procurement/quotations/create',
    kind: 'create',
    subscribed: true,
    keywords: 'record bid quote'
  },
  {
    id: 'proc-awards',
    label: 'Award Recommendations',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'RFQ, Tender & Award',
    to: '/procurement/awards',
    kind: 'page',
    subscribed: true,
    keywords: 'winner evaluation award decision'
  },
  {
    id: 'proc-awards-create',
    label: 'Create Award Recommendation',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'RFQ, Tender & Award',
    to: '/procurement/awards/create',
    kind: 'create',
    subscribed: true,
    keywords: 'new award recommendation'
  },
  {
    id: 'proc-evaluation-criteria',
    label: 'Evaluation Criteria',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'RFQ, Tender & Award',
    to: '/procurement/evaluation-criteria',
    kind: 'page',
    subscribed: true,
    keywords: 'scoring rubric weights knockout'
  },
  {
    id: 'proc-evaluation-criteria-create',
    label: 'Create Evaluation Criterion',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'RFQ, Tender & Award',
    to: '/procurement/evaluation-criteria/create',
    kind: 'create',
    subscribed: true,
    keywords: 'new scoring criterion'
  },
  {
    id: 'proc-supplier-portal',
    label: 'Supplier Portal',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'RFQ, Tender & Award',
    to: '/procurement/supplier-portal',
    kind: 'page',
    subscribed: true,
    keywords: 'vendor portal bids delivery notices price lists invoices'
  },
  {
    id: 'proc-orders',
    label: 'Purchase Orders',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Purchasing & Commitments',
    to: '/procurement/orders',
    kind: 'page',
    subscribed: true,
    keywords: 'po orders purchasing commitments call off supplier'
  },
  {
    id: 'proc-orders-create',
    label: 'Create Purchase Order',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Purchasing & Commitments',
    to: '/procurement/orders/create',
    kind: 'create',
    subscribed: true,
    keywords: 'new po purchase order call off'
  },
  {
    id: 'proc-agreements',
    label: 'Framework Agreements',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Purchasing & Commitments',
    to: '/procurement/agreements',
    kind: 'page',
    subscribed: true,
    keywords: 'blanket order rate contract value contract quantity contract price book'
  },
  {
    id: 'proc-agreements-create',
    label: 'Create Framework Agreement',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Purchasing & Commitments',
    to: '/procurement/agreements/create',
    kind: 'create',
    subscribed: true,
    keywords: 'new framework agreement rate contract blanket'
  },
  {
    id: 'proc-delivery-notices',
    label: 'Delivery Notices',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Receiving & Inspection',
    to: '/procurement/delivery-notices',
    kind: 'page',
    subscribed: true,
    keywords: 'asn advance shipping notice dispatch arrival vehicle gate pass'
  },
  {
    id: 'proc-delivery-notices-create',
    label: 'Create Delivery Notice',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Receiving & Inspection',
    to: '/procurement/delivery-notices/create',
    kind: 'create',
    subscribed: true,
    keywords: 'new delivery notice asn dispatch'
  },
  {
    id: 'proc-receipts',
    label: 'Goods Receipts',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Receiving & Inspection',
    to: '/procurement/receipts',
    kind: 'page',
    subscribed: true,
    keywords: 'grn goods receipt note receiving dock gate pass stock operation'
  },
  {
    id: 'proc-receipts-create',
    label: 'Create Goods Receipt',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Receiving & Inspection',
    to: '/procurement/receipts/create',
    kind: 'create',
    subscribed: true,
    keywords: 'new grn goods receipt note dock count'
  },
  {
    id: 'proc-inspections',
    label: 'Quality Inspections',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Receiving & Inspection',
    to: '/procurement/inspections',
    kind: 'page',
    subscribed: true,
    keywords: 'qc quality inspection checklist sampling lab test disposition concession'
  },
  {
    id: 'proc-inspections-create',
    label: 'Create Quality Inspection',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Receiving & Inspection',
    to: '/procurement/inspections/create',
    kind: 'create',
    subscribed: true,
    keywords: 'new quality inspection qc grn sampling'
  },
  {
    id: 'proc-inspection-checklists-create',
    label: 'Create Inspection Checklist',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Receiving & Inspection',
    to: '/procurement/inspection-checklists/create',
    kind: 'create',
    subscribed: true,
    keywords: 'new qc checklist template standard threshold'
  },
  {
    id: 'proc-service-acceptances',
    label: 'Service Acceptances',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Receiving & Inspection',
    to: '/procurement/service-acceptances',
    kind: 'page',
    subscribed: true,
    keywords: 'ses service entry sheet acceptance certificate milestone retention sla'
  },
  {
    id: 'proc-service-acceptances-create',
    label: 'Create Service Acceptance',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Receiving & Inspection',
    to: '/procurement/service-acceptances/create',
    kind: 'create',
    subscribed: true,
    keywords: 'new ses service acceptance certificate milestone'
  },
  {
    id: 'proc-returns',
    label: 'Supplier Returns',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Receiving & Inspection',
    to: '/procurement/returns',
    kind: 'page',
    subscribed: true,
    keywords: 'rtv return to vendor stock reversal debit note replacement recall'
  },
  {
    id: 'proc-returns-create',
    label: 'Create Supplier Return',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Receiving & Inspection',
    to: '/procurement/returns/create',
    kind: 'create',
    subscribed: true,
    keywords: 'new rtv supplier return reversal damaged recall'
  },
  {
    id: 'proc-contracts',
    label: 'Procurement Contracts',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Contracts & Claims',
    to: '/procurement/contracts',
    kind: 'page',
    subscribed: true,
    keywords: 'contracts milestones amendments clauses signatories renewal'
  },
  {
    id: 'proc-contracts-create',
    label: 'Create Procurement Contract',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Contracts & Claims',
    to: '/procurement/contracts/create',
    kind: 'create',
    subscribed: true,
    keywords: 'new contract agreement supplier milestones clauses'
  },
  {
    id: 'proc-clauses-create',
    label: 'Create Clause',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Contracts & Claims',
    to: '/procurement/clauses/create',
    kind: 'create',
    subscribed: true,
    keywords: 'new legal clause library template mandatory'
  },
  {
    id: 'proc-guarantees',
    label: 'Supplier Guarantees',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Contracts & Claims',
    to: '/procurement/guarantees',
    kind: 'page',
    subscribed: true,
    keywords: 'performance bond bid security advance guarantee bank warranty forfeiture'
  },
  {
    id: 'proc-guarantees-create',
    label: 'Create Supplier Guarantee',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Contracts & Claims',
    to: '/procurement/guarantees/create',
    kind: 'create',
    subscribed: true,
    keywords: 'new guarantee performance bond bid security bank'
  },
  {
    id: 'proc-claims',
    label: 'Supplier Claims',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Contracts & Claims',
    to: '/procurement/claims',
    kind: 'page',
    subscribed: true,
    keywords: 'supplier claim liquidated damages shortage defect warranty recovery'
  },
  {
    id: 'proc-claims-create',
    label: 'Raise Supplier Claim',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Contracts & Claims',
    to: '/procurement/claims/create',
    kind: 'create',
    subscribed: true,
    keywords: 'new claim damages dispute recovery'
  },
  {
    id: 'proc-import-shipments',
    label: 'Import Shipments',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Import Logistics',
    to: '/procurement/import-shipments',
    kind: 'page',
    subscribed: true,
    keywords: 'import shipment lc letter of credit customs landed cost djibouti modjo freight'
  },
  {
    id: 'proc-import-shipments-create',
    label: 'Create Import Shipment',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Import Logistics',
    to: '/procurement/import-shipments/create',
    kind: 'create',
    subscribed: true,
    keywords: 'new import shipment lc customs landed cost'
  },
  {
    id: 'proc-invoices',
    label: 'Supplier Invoices',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Invoicing & AP',
    to: '/procurement/invoices',
    kind: 'page',
    subscribed: true,
    keywords: 'supplier invoice billing fiscal receipt vat withholding credit note'
  },
  {
    id: 'proc-invoices-create',
    label: 'Create Supplier Invoice',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Invoicing & AP',
    to: '/procurement/invoices/create',
    kind: 'create',
    subscribed: true,
    keywords: 'new supplier invoice register billing'
  },
  {
    id: 'proc-invoice-matches',
    label: 'Invoice Matches',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Invoicing & AP',
    to: '/procurement/invoice-matches',
    kind: 'page',
    subscribed: true,
    keywords: 'two way three way four way match variance exception tolerance'
  },
  {
    id: 'proc-ap-handovers',
    label: 'AP Handovers',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Invoicing & AP',
    to: '/procurement/ap-handovers',
    kind: 'page',
    subscribed: true,
    keywords: 'accounts payable handover accounting ams evidence pack settlement payment'
  },
  {
    id: 'proc-period-locks',
    label: 'Procurement Period Locks',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Period Control',
    to: '/procurement/period-locks',
    kind: 'page',
    subscribed: true,
    keywords: 'period control cutoff lock reopen gl accounting'
  },
  {
    id: 'proc-period-locks-create',
    label: 'Create Period Lock',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Period Control',
    to: '/procurement/period-locks/create',
    kind: 'create',
    subscribed: true,
    keywords: 'new period lock cutoff'
  },
  {
    id: 'proc-categories',
    label: 'Procurement Categories',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Foundation & Policy',
    to: '/procurement/categories',
    kind: 'page',
    subscribed: true,
    keywords: 'spend taxonomy goods services'
  },
  {
    id: 'proc-categories-create',
    label: 'Create Procurement Category',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Foundation & Policy',
    to: '/procurement/categories/create',
    kind: 'create',
    subscribed: true,
    keywords: 'new category'
  },
  {
    id: 'proc-units',
    label: 'Procurement Units',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Foundation & Policy',
    to: '/procurement/units',
    kind: 'page',
    subscribed: true,
    keywords: 'buying teams departments'
  },
  {
    id: 'proc-units-create',
    label: 'Create Procurement Unit',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Foundation & Policy',
    to: '/procurement/units/create',
    kind: 'create',
    subscribed: true,
    keywords: 'new procurement unit'
  },
  {
    id: 'proc-methods',
    label: 'Purchase Methods',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Foundation & Policy',
    to: '/procurement/methods',
    kind: 'page',
    subscribed: true,
    keywords: 'thresholds direct rfq open tender'
  },
  {
    id: 'proc-methods-create',
    label: 'Create Purchase Method',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Foundation & Policy',
    to: '/procurement/methods/create',
    kind: 'create',
    subscribed: true,
    keywords: 'new purchase method'
  },
  {
    id: 'proc-routing-rules',
    label: 'Approval & Assignment Rules',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Foundation & Policy',
    to: '/procurement/routing-rules',
    kind: 'page',
    subscribed: true,
    keywords: 'approval routes buyer assignment delegations workflow'
  },
  {
    id: 'proc-committee-mandates',
    label: 'Committee Mandates',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Foundation & Policy',
    to: '/procurement/committee-mandates',
    kind: 'page',
    subscribed: true,
    keywords: 'tender committee opening scoring mandate'
  },
  {
    id: 'proc-committee-mandates-create',
    label: 'Create Committee Mandate',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Foundation & Policy',
    to: '/procurement/committee-mandates/create',
    kind: 'create',
    subscribed: true,
    keywords: 'new committee mandate'
  },
  {
    id: 'proc-tolerances',
    label: 'Receipt & Matching Rules',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Foundation & Policy',
    to: '/procurement/tolerances',
    kind: 'page',
    subscribed: true,
    keywords: 'tolerance 3-way matching receipt rules'
  },
  {
    id: 'proc-suppliers',
    label: 'Supplier Hub',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Supplier Lifecycle',
    to: '/procurement/suppliers',
    kind: 'page',
    subscribed: true,
    keywords: 'vendors directory active suppliers'
  },
  {
    id: 'proc-supplier-registrations',
    label: 'Supplier Registrations',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Supplier Lifecycle',
    to: '/procurement/supplier-registrations',
    kind: 'page',
    subscribed: true,
    keywords: 'vendor onboarding verification compliance'
  },
  {
    id: 'proc-supplier-registrations-create',
    label: 'Create Supplier Registration',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Supplier Lifecycle',
    to: '/procurement/supplier-registrations/create',
    kind: 'create',
    subscribed: true,
    keywords: 'new supplier registration onboarding'
  },
  {
    id: 'proc-scorecards',
    label: 'Supplier Scorecards',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Supplier Performance',
    to: '/procurement/scorecards',
    kind: 'page',
    subscribed: true,
    keywords: 'vendor performance rating kpi'
  },
  {
    id: 'proc-scorecards-create',
    label: 'Create Supplier Scorecard',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Supplier Performance',
    to: '/procurement/scorecards/create',
    kind: 'create',
    subscribed: true,
    keywords: 'new scorecard evaluation'
  },
  {
    id: 'proc-improvement-actions',
    label: 'Improvement Actions',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Supplier Performance',
    to: '/procurement/improvement-actions',
    kind: 'page',
    subscribed: true,
    keywords: 'capa corrective plan vendor'
  },
  {
    id: 'proc-improvement-actions-create',
    label: 'Create Improvement Action',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Supplier Performance',
    to: '/procurement/improvement-actions/create',
    kind: 'create',
    subscribed: true,
    keywords: 'new improvement action'
  },
  {
    id: 'proc-performance-setup',
    label: 'Performance Setup',
    module: 'Procurement',
    moduleId: 'procurement',
    section: 'Supplier Performance',
    to: '/procurement/performance-setup',
    kind: 'page',
    subscribed: true,
    keywords: 'criteria sets rating bands setup'
  },

  // ── Human Resources Pages ───────────────────────────────────────────────────
  {
    id: 'hr-employees',
    label: 'Employee Directory',
    module: 'Human Resources',
    moduleId: 'hr',
    section: 'Employees',
    to: '/hr/employees',
    kind: 'page',
    subscribed: true,
    keywords: 'staff profiles people directory'
  },
  {
    id: 'hr-employees-create',
    label: 'Create Employee',
    module: 'Human Resources',
    moduleId: 'hr',
    section: 'Employees',
    to: '/hr/employees/create',
    kind: 'create',
    subscribed: true,
    keywords: 'hire onboard new employee'
  },
  {
    id: 'hr-movements',
    label: 'Employee Movement',
    module: 'Human Resources',
    moduleId: 'hr',
    section: 'Employees',
    to: '/hr/movements',
    kind: 'page',
    subscribed: true,
    keywords: 'promotion transfer demotion acting salary change'
  },
  {
    id: 'hr-movements-create',
    label: 'Create Employee Movement',
    module: 'Human Resources',
    moduleId: 'hr',
    section: 'Employees',
    to: '/hr/movements/create',
    kind: 'create',
    subscribed: true,
    keywords: 'new transfer promotion movement'
  },
  {
    id: 'hr-org-structures',
    label: 'Org Structures',
    module: 'Human Resources',
    moduleId: 'hr',
    section: 'Organization & Structure',
    to: '/hr/org-structures',
    kind: 'page',
    subscribed: true,
    keywords: 'departments divisions hierarchy organization units'
  },
  {
    id: 'hr-org-structures-create',
    label: 'Create Org Structure',
    module: 'Human Resources',
    moduleId: 'hr',
    section: 'Organization & Structure',
    to: '/hr/org-structures/create',
    kind: 'create',
    subscribed: true,
    keywords: 'new department org unit'
  },
  {
    id: 'hr-job-positions',
    label: 'Job Positions',
    module: 'Human Resources',
    moduleId: 'hr',
    section: 'Organization & Structure',
    to: '/hr/job-positions',
    kind: 'page',
    subscribed: true,
    keywords: 'roles vacancies positions'
  },
  {
    id: 'hr-job-positions-create',
    label: 'Create Job Position',
    module: 'Human Resources',
    moduleId: 'hr',
    section: 'Organization & Structure',
    to: '/hr/job-positions/create',
    kind: 'create',
    subscribed: true,
    keywords: 'new job position'
  },
  {
    id: 'hr-job-titles',
    label: 'Job Titles',
    module: 'Human Resources',
    moduleId: 'hr',
    section: 'Organization & Structure',
    to: '/hr/job-titles',
    kind: 'page',
    subscribed: true,
    keywords: 'titles designations'
  },
  {
    id: 'hr-job-levels',
    label: 'Job Levels',
    module: 'Human Resources',
    moduleId: 'hr',
    section: 'Organization & Structure',
    to: '/hr/job-levels',
    kind: 'page',
    subscribed: true,
    keywords: 'grades hierarchy levels'
  },
  {
    id: 'hr-salary-scales',
    label: 'Salary Scales',
    module: 'Human Resources',
    moduleId: 'hr',
    section: 'Organization & Structure',
    to: '/hr/salary-scales',
    kind: 'page',
    subscribed: true,
    keywords: 'pay grades matrix compensation'
  },
  {
    id: 'hr-headcount-planning',
    label: 'Headcount Planning',
    module: 'Human Resources',
    moduleId: 'hr',
    section: 'Organization & Structure',
    to: '/hr/headcount-planning',
    kind: 'page',
    subscribed: true,
    keywords: 'workforce budget staffing plan'
  },
  {
    id: 'hr-headcount-monitoring',
    label: 'Headcount Monitoring',
    module: 'Human Resources',
    moduleId: 'hr',
    section: 'Organization & Structure',
    to: '/hr/headcount-monitoring',
    kind: 'page',
    subscribed: true,
    keywords: 'headcount variance tracking'
  },
  {
    id: 'hr-committees',
    label: 'HR Committees',
    module: 'Human Resources',
    moduleId: 'hr',
    section: 'Organization & Structure',
    to: '/hr/committees',
    kind: 'page',
    subscribed: true,
    keywords: 'committees governance'
  },
  {
    id: 'hr-fields-of-study',
    label: 'Fields of Study',
    module: 'Human Resources',
    moduleId: 'hr',
    section: 'Organization & Structure',
    to: '/hr/fields-of-study',
    kind: 'page',
    subscribed: true,
    keywords: 'education qualifications degrees'
  },
  {
    id: 'hr-institutions',
    label: 'Institutions',
    module: 'Human Resources',
    moduleId: 'hr',
    section: 'Organization & Structure',
    to: '/hr/institutions',
    kind: 'page',
    subscribed: true,
    keywords: 'universities colleges schools'
  },
  {
    id: 'hr-calendar',
    label: 'Calendar',
    module: 'Human Resources',
    moduleId: 'hr',
    section: 'Work Calendar & Shifts',
    to: '/hr/calendar',
    kind: 'page',
    subscribed: true,
    keywords: 'work calendar holidays shifts roster'
  },
  {
    id: 'hr-shift-patterns',
    label: 'Shift Patterns',
    module: 'Human Resources',
    moduleId: 'hr',
    section: 'Work Calendar & Shifts',
    to: '/hr/shift-patterns',
    kind: 'page',
    subscribed: true,
    keywords: 'work shifts schedules'
  },
  {
    id: 'hr-attendance',
    label: 'Daily Attendance',
    module: 'Human Resources',
    moduleId: 'hr',
    section: 'Work Calendar & Shifts',
    to: '/hr/attendance',
    kind: 'page',
    subscribed: true,
    keywords: 'check in out biometric logs'
  },
  {
    id: 'hr-shift-swaps',
    label: 'Shift Swaps',
    module: 'Human Resources',
    moduleId: 'hr',
    section: 'Work Calendar & Shifts',
    to: '/hr/shift-swaps',
    kind: 'page',
    subscribed: true,
    keywords: 'exchange shift schedule'
  },
  {
    id: 'hr-leave-requests',
    label: 'Leave Requests',
    module: 'Human Resources',
    moduleId: 'hr',
    section: 'Leave & Absence',
    to: '/hr/leave-requests',
    kind: 'page',
    subscribed: true,
    keywords: 'time off annual sick leave vacation'
  },
  {
    id: 'hr-leave-requests-create',
    label: 'Create Leave Request',
    module: 'Human Resources',
    moduleId: 'hr',
    section: 'Leave & Absence',
    to: '/hr/leave-requests/create',
    kind: 'create',
    subscribed: true,
    keywords: 'apply request time off'
  },
  {
    id: 'hr-leave-allocations',
    label: 'Leave Allocations',
    module: 'Human Resources',
    moduleId: 'hr',
    section: 'Leave & Absence',
    to: '/hr/leave-allocations',
    kind: 'page',
    subscribed: true,
    keywords: 'entitlement quota annual grant'
  },
  {
    id: 'hr-leave-balances',
    label: 'Leave Balances',
    module: 'Human Resources',
    moduleId: 'hr',
    section: 'Leave & Absence',
    to: '/hr/leave-balances',
    kind: 'page',
    subscribed: true,
    keywords: 'remaining leave days balance'
  },
  {
    id: 'hr-leave-encashments',
    label: 'Leave Encashments',
    module: 'Human Resources',
    moduleId: 'hr',
    section: 'Leave & Absence',
    to: '/hr/leave-encashments',
    kind: 'page',
    subscribed: true,
    keywords: 'cash out unused leave'
  },
  {
    id: 'hr-leave-policies',
    label: 'Leave Policies',
    module: 'Human Resources',
    moduleId: 'hr',
    section: 'Leave & Absence',
    to: '/hr/leave-policies',
    kind: 'page',
    subscribed: true,
    keywords: 'accrual rules carryover'
  },
  {
    id: 'hr-leave-types',
    label: 'Leave Types',
    module: 'Human Resources',
    moduleId: 'hr',
    section: 'Leave & Absence',
    to: '/hr/leave-types',
    kind: 'page',
    subscribed: true,
    keywords: 'annual sick maternity'
  },
  {
    id: 'hr-separations',
    label: 'Employee Separations',
    module: 'Human Resources',
    moduleId: 'hr',
    section: 'Separations & Exit',
    to: '/hr/separations',
    kind: 'page',
    subscribed: true,
    keywords: 'termination resignation offboarding exit'
  },
  {
    id: 'hr-exit-clearance',
    label: 'Exit Clearance',
    module: 'Human Resources',
    moduleId: 'hr',
    section: 'Separations & Exit',
    to: '/hr/exit-clearance',
    kind: 'page',
    subscribed: true,
    keywords: 'offboarding handover clearance'
  },
  {
    id: 'hr-final-settlements',
    label: 'Final Settlements',
    module: 'Human Resources',
    moduleId: 'hr',
    section: 'Separations & Exit',
    to: '/hr/final-settlements',
    kind: 'page',
    subscribed: true,
    keywords: 'severance end of service settlement'
  },
  {
    id: 'hr-letters',
    label: 'Employee Letters',
    module: 'Human Resources',
    moduleId: 'hr',
    section: 'Letters & Services',
    to: '/hr/letters',
    kind: 'page',
    subscribed: true,
    keywords: 'certificates experience letters'
  },
  {
    id: 'hr-letter-templates',
    label: 'Letter Templates',
    module: 'Human Resources',
    moduleId: 'hr',
    section: 'Letters & Services',
    to: '/hr/letter-templates',
    kind: 'page',
    subscribed: true,
    keywords: 'hr document templates'
  },
  {
    id: 'hr-service-requests',
    label: 'HR Service Requests',
    module: 'Human Resources',
    moduleId: 'hr',
    section: 'Letters & Services',
    to: '/hr/service-requests',
    kind: 'page',
    subscribed: true,
    keywords: 'tickets employee helpdesk'
  },
  {
    id: 'hr-service-agreements',
    label: 'HR Service Agreements',
    module: 'Human Resources',
    moduleId: 'hr',
    section: 'Multi-Entity Workforce',
    to: '/hr/service-agreements',
    kind: 'page',
    subscribed: true,
    keywords: 'intercompany shared services sla'
  },
  {
    id: 'hr-client-assignments',
    label: 'Client Assignments',
    module: 'Human Resources',
    moduleId: 'hr',
    section: 'Multi-Entity Workforce',
    to: '/hr/client-assignments',
    kind: 'page',
    subscribed: true,
    keywords: 'secondment client deployment'
  },

  {
    id: 'mod-company-setup',
    label: 'Company Setup',
    module: 'Company Setup',
    moduleId: 'company-setup',
    section: 'Module Workspace',
    to: '/company-setup/entities',
    kind: 'module',
    subscribed: true,
    keywords: 'entities entity types business group organization branch outlet'
  },
  {
    id: 'cs-entity-types',
    label: 'Entity Types',
    module: 'Company Setup',
    moduleId: 'company-setup',
    section: 'Company Setup',
    to: '/company-setup/entity-types',
    kind: 'page',
    subscribed: true,
    keywords: 'business group organization branch shop outlet hierarchy levels'
  },
  {
    id: 'cs-entities',
    label: 'Entities',
    module: 'Company Setup',
    moduleId: 'company-setup',
    section: 'Company Setup',
    to: '/company-setup/entities',
    kind: 'page',
    subscribed: true,
    keywords: 'business group organization branch shop outlet tax tin vat'
  },
  {
    id: 'cs-entities-create',
    label: 'Create Entity',
    module: 'Company Setup',
    moduleId: 'company-setup',
    section: 'Company Setup',
    to: '/company-setup/entities/create',
    kind: 'create',
    subscribed: true,
    keywords: 'new business group organization branch shop'
  },
  // ── Unsubscribed Suite Modules (discoverable across global search) ──────────
  {
    id: 'suite-accounting',
    label: 'Accounting',
    module: 'Accounting',
    moduleId: 'suite',
    section: 'Not Subscribed',
    to: '/',
    kind: 'module',
    subscribed: false,
    keywords: 'general ledger chart of accounts journals payables receivables'
  },
  {
    id: 'suite-system',
    label: 'System Configuration',
    module: 'Platform Configuration',
    moduleId: 'suite',
    section: 'Not Subscribed',
    to: '/',
    kind: 'module',
    subscribed: false,
    keywords: 'roles permissions audit logs security'
  },
  {
    id: 'suite-settings',
    label: 'Settings',
    module: 'Platform Configuration',
    moduleId: 'suite',
    section: 'Not Subscribed',
    to: '/',
    kind: 'module',
    subscribed: false,
    keywords: 'preferences parameters notifications'
  },
  {
    id: 'help-center',
    label: 'Help Center',
    module: 'Help Center',
    moduleId: 'help',
    section: 'Support',
    to: '/help',
    kind: 'page',
    subscribed: true,
    keywords: 'help support guide documentation faq shortcuts'
  }
];

export const QUICK_COMMANDS: GlobalSearchItem[] = [
  {
    id: 'cmd-create-pr',
    label: 'Create Purchase Requisition',
    module: 'Command',
    moduleId: 'procurement',
    section: 'Quick Action',
    to: '/procurement/requisitions/create',
    kind: 'command',
    subscribed: true,
    keywords: 'new pr purchase request requisition'
  },
  {
    id: 'cmd-create-leave',
    label: 'Create Leave Request',
    module: 'Command',
    moduleId: 'hr',
    section: 'Quick Action',
    to: '/hr/leave-requests/create',
    kind: 'command',
    subscribed: true,
    keywords: 'new leave request vacation holiday'
  },
  {
    id: 'cmd-theme-dark',
    label: 'Switch to Dark Mode',
    module: 'Command',
    moduleId: 'platform',
    section: 'Appearance',
    to: '#cmd',
    kind: 'command',
    commandId: 'set-theme-dark',
    subscribed: true,
    keywords: 'theme dark mode night appearance'
  },
  {
    id: 'cmd-theme-light',
    label: 'Switch to Light Mode',
    module: 'Command',
    moduleId: 'platform',
    section: 'Appearance',
    to: '#cmd',
    kind: 'command',
    commandId: 'set-theme-light',
    subscribed: true,
    keywords: 'theme light mode day appearance'
  },
  {
    id: 'cmd-theme-auto',
    label: 'Theme: Automatic (System)',
    module: 'Command',
    moduleId: 'platform',
    section: 'Appearance',
    to: '#cmd',
    kind: 'command',
    commandId: 'set-theme-system',
    subscribed: true,
    keywords: 'theme automatic auto system os appearance'
  },
  {
    id: 'cmd-toggle-calendar',
    label: 'Switch Calendar (GC / EC)',
    module: 'Command',
    moduleId: 'platform',
    section: 'Workspace',
    to: '#cmd',
    kind: 'command',
    commandId: 'toggle-calendar',
    subscribed: true,
    keywords: 'calendar gregorian ethiopian gc ec date'
  },
  {
    id: 'cmd-toggle-locale',
    label: 'Switch Language (English / አማርኛ)',
    module: 'Command',
    moduleId: 'platform',
    section: 'Workspace',
    to: '#cmd',
    kind: 'command',
    commandId: 'toggle-locale',
    subscribed: true,
    keywords: 'language amharic english locale globe'
  },
  {
    id: 'cmd-switch-branch',
    label: 'Manage Entities & Branches',
    module: 'Command',
    moduleId: 'company-setup',
    section: 'Workspace',
    to: '/company-setup/entities',
    kind: 'command',
    subscribed: true,
    keywords: 'switch branch entity company outlet store location'
  },
  {
    id: 'cmd-toggle-sidebar',
    label: 'Toggle Sidebar',
    module: 'Command',
    moduleId: 'platform',
    section: 'Workspace',
    to: '#cmd',
    kind: 'command',
    commandId: 'toggle-sidebar',
    subscribed: true,
    keywords: 'collapse expand sidebar navigation'
  }
];

function getLiveRecordItems(): GlobalSearchItem[] {
  const items: GlobalSearchItem[] = [];

  for (const pr of purchaseRequisitionsStore.value) {
    items.push({
      id: `rec-pr-${pr.id}`,
      recordCode: pr.requisition_number,
      label: pr.title,
      module: 'Procurement',
      moduleId: 'procurement',
      section: `${pr.requisition_number} · Purchase Requisition`,
      to: `/procurement/requisitions/${pr.id}`,
      kind: 'record',
      subscribed: true,
      keywords: `${pr.requisition_number} ${pr.title} ${pr.justification || ''}`
    });
  }

  for (const plan of procurementPlansStore.value) {
    items.push({
      id: `rec-plan-${plan.id}`,
      recordCode: plan.plan_number,
      label: plan.name,
      module: 'Procurement',
      moduleId: 'procurement',
      section: `${plan.plan_number} · Annual Plan`,
      to: `/procurement/plans/${plan.id}`,
      kind: 'record',
      subscribed: true,
      keywords: `${plan.plan_number} ${plan.name}`
    });
  }

  for (const rfq of rfqsStore.value) {
    items.push({
      id: `rec-rfq-${rfq.id}`,
      recordCode: rfq.rfq_number,
      label: rfq.title,
      module: 'Procurement',
      moduleId: 'procurement',
      section: `${rfq.rfq_number} · RFQ / Tender`,
      to: `/procurement/rfqs/${rfq.id}`,
      kind: 'record',
      subscribed: true,
      keywords: `${rfq.rfq_number} ${rfq.title}`
    });
  }

  for (const po of purchaseOrdersStore.value) {
    items.push({
      id: `rec-po-${po.id}`,
      recordCode: po.order_number,
      label: `${po.supplier_name} Order`,
      module: 'Procurement',
      moduleId: 'procurement',
      section: `${po.order_number} · Purchase Order`,
      to: `/procurement/orders/${po.id}`,
      kind: 'record',
      subscribed: true,
      keywords: `${po.order_number} ${po.supplier_name} ${po.supplier_code} ${po.entity_name || ''}`
    });
  }

  for (const sup of suppliersStore.value) {
    items.push({
      id: `rec-sup-${sup.id}`,
      recordCode: sup.code,
      label: sup.trade_name || sup.legal_name,
      module: 'Procurement',
      moduleId: 'procurement',
      section: `${sup.code} · Supplier`,
      to: `/procurement/suppliers/${sup.id}`,
      kind: 'record',
      subscribed: true,
      keywords: `${sup.code} ${sup.trade_name} ${sup.legal_name} ${sup.tin}`
    });
  }

  for (const sc of scorecardsStore.value) {
    items.push({
      id: `rec-sc-${sc.id}`,
      recordCode: sc.code,
      label: sc.name,
      module: 'PMS',
      moduleId: 'pms',
      section: `${sc.code} · Scorecard`,
      to: `/pms/scorecards/${sc.id}`,
      kind: 'record',
      subscribed: true,
      keywords: `${sc.code} ${sc.name}`
    });
  }

  for (const emp of staffList) {
    items.push({
      id: `rec-emp-${emp.id}`,
      recordCode: emp.code,
      label: emp.name,
      module: 'HR',
      moduleId: 'hr',
      section: `${emp.code} · ${emp.position}`,
      to: '/hr/employees',
      kind: 'record',
      subscribed: true,
      keywords: `${emp.code} ${emp.name} ${emp.position} ${emp.department} ${emp.entity_name}`
    });
  }

  for (const alloc of allocationsData.value) {
    items.push({
      id: `rec-lal-${alloc.id}`,
      recordCode: alloc.code,
      label: `${alloc.employee_name} Leave Quota`,
      module: 'HR',
      moduleId: 'hr',
      section: `${alloc.code} · Leave Allocation`,
      to: `/hr/leave-allocations/${alloc.id}`,
      kind: 'record',
      subscribed: true,
      keywords: `${alloc.code} ${alloc.employee_name} ${alloc.employee_code}`
    });
  }

  for (const sep of separationsData.value) {
    items.push({
      id: `rec-sep-${sep.id}`,
      recordCode: sep.code,
      label: `${sep.employee_name} Separation`,
      module: 'HR',
      moduleId: 'hr',
      section: `${sep.code} · Separation Case`,
      to: '/hr/separations',
      kind: 'record',
      subscribed: true,
      keywords: `${sep.code} ${sep.employee_name} ${sep.employee_code}`
    });
  }

  for (const ot of overtimeRequestsData.value) {
    items.push({
      id: `rec-ot-${ot.id}`,
      recordCode: ot.code,
      label: `${ot.employee_name} Overtime`,
      module: 'HR',
      moduleId: 'hr',
      section: `${ot.code} · Overtime Request`,
      to: '/hr/overtime',
      kind: 'record',
      subscribed: true,
      keywords: `${ot.code} ${ot.employee_name} ${ot.employee_code}`
    });
  }

  return items;
}

export const findCatalogItemByPath = (path: string): GlobalSearchItem | undefined => {
  const clean = path.split('?')[0];
  return (
    GLOBAL_SEARCH_CATALOG.find((item) => item.to === clean && item.kind !== 'create') ||
    GLOBAL_SEARCH_CATALOG.find((item) => item.to === clean)
  );
};

export const searchLiveRecords = (rawQuery: string, limit = 6): GlobalSearchItem[] => {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return [];
  const scored: Array<{ item: GlobalSearchItem; score: number }> = [];

  for (const item of getLiveRecordItems()) {
    const code = (item.recordCode ?? '').toLowerCase();
    const label = item.label.toLowerCase();
    const keywords = (item.keywords ?? '').toLowerCase();

    let score = 0;
    if (code === q) score += 160;
    else if (code.startsWith(q)) score += 130;
    else if (code.includes(q)) score += 105;
    else if (label.startsWith(q)) score += 80;
    else if (label.includes(q)) score += 60;
    else if (keywords.includes(q)) score += 35;

    if (score > 0) {
      scored.push({ item, score });
    }
  }

  scored.sort((a, b) => b.score - a.score || (a.item.recordCode || '').localeCompare(b.item.recordCode || ''));
  return scored.slice(0, limit).map((s) => s.item);
};

export const searchQuickCommands = (rawQuery: string, limit = 5): GlobalSearchItem[] => {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return QUICK_COMMANDS.slice(0, limit);

  const scored: Array<{ item: GlobalSearchItem; score: number }> = [];
  for (const cmd of QUICK_COMMANDS) {
    const label = cmd.label.toLowerCase();
    const keywords = (cmd.keywords ?? '').toLowerCase();
    let score = 0;
    if (label === q) score += 120;
    else if (label.startsWith(q)) score += 90;
    else if (label.includes(q)) score += 65;
    else if (keywords.includes(q)) score += 45;
    if (score > 0) scored.push({ item: cmd, score });
  }
  scored.sort((a, b) => b.score - a.score || a.item.label.localeCompare(b.item.label));
  return scored.slice(0, limit).map((s) => s.item);
};

export const searchGlobalCatalog = (rawQuery: string, limit = 12): GlobalSearchItem[] => {
  const q = rawQuery.trim().toLowerCase();
  if (!q) {
    return GLOBAL_SEARCH_CATALOG.filter((item) => item.subscribed && item.kind !== 'create').slice(
      0,
      limit
    );
  }

  const scored: Array<{ item: GlobalSearchItem; score: number }> = [];

  for (const item of GLOBAL_SEARCH_CATALOG) {
    const label = item.label.toLowerCase();
    const module = item.module.toLowerCase();
    const section = item.section.toLowerCase();
    const keywords = (item.keywords ?? '').toLowerCase();

    let score = 0;
    if (label === q) score += 120;
    else if (label.startsWith(q)) score += 90;
    else if (label.includes(` ${q}`)) score += 70;
    else if (label.includes(q)) score += 55;
    else if (module.startsWith(q)) score += 45;
    else if (module.includes(q)) score += 35;
    else if (section.includes(q)) score += 25;
    else if (keywords.includes(q)) score += 18;

    if (score > 0) {
      if (item.kind === 'module') score += 8;
      else if (item.kind === 'page') score += 4;
      if (!item.subscribed) score -= 12;
      scored.push({ item, score });
    }
  }

  scored.sort((a, b) => b.score - a.score || a.item.label.localeCompare(b.item.label));
  return scored.slice(0, limit).map((entry) => entry.item);
};
