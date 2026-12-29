import { createRouter, createWebHistory } from 'vue-router';
import { recordRouteForModule, saveScrollPosition } from '../composables/useModuleState';
import { closeStatusTransitionModal } from '../composables/useStatusTransitionModal';
import {
  getIsActiveFormDirty,
  isFormRoutePath,
  promptUnsavedChanges,
  resetActiveFormTracking,
  setUnsavedGuardRouter,
  shouldBypassUnsavedGuard
} from '../composables/useUnsavedFormGuard';
import Home from '../views/Home.vue';
import HelpCenterView from '../views/help/HelpCenterView.vue';
import StockSummary from '../views/inventory/StockSummary.vue';
import EmployeeProfile from '../views/hr/EmployeeProfile.vue';
import EmployeeCreate from '../views/hr/EmployeeCreate.vue';
import OrgStructuresView from '../views/hr/OrgStructuresView.vue';
import OrgStructureCreate from '../views/hr/OrgStructureCreate.vue';
import OrganizationUnitsView from '../views/hr/OrganizationUnitsView.vue';
import SalaryScalesView from '../views/hr/SalaryScalesView.vue';
import SalaryScaleCreate from '../views/hr/SalaryScaleCreate.vue';
import SalaryScaleDetail from '../views/hr/SalaryScaleDetail.vue';
import JobPositionsView from '../views/hr/JobPositionsView.vue';
import JobPositionCreate from '../views/hr/JobPositionCreate.vue';
import JobTitlesView from '../views/hr/JobTitlesView.vue';
import JobTitleCreate from '../views/hr/JobTitleCreate.vue';
import JobLevelsView from '../views/hr/JobLevelsView.vue';
import HeadcountPlanningView from '../views/hr/HeadcountPlanningView.vue';
import HeadcountPlanCreate from '../views/hr/HeadcountPlanCreate.vue';
import HeadcountMonitoringView from '../views/hr/HeadcountMonitoringView.vue';
import FieldsOfStudyView from '../views/hr/FieldsOfStudyView.vue';
import InstitutionsView from '../views/hr/InstitutionsView.vue';
import CommitteesView from '../views/hr/CommitteesView.vue';
import CommitteeCreate from '../views/hr/CommitteeCreate.vue';
import CalendarView from '../views/hr/CalendarView.vue';
import WorkShiftsView from '../views/hr/WorkShiftsView.vue';
import WorkShiftCreate from '../views/hr/WorkShiftCreate.vue';
import ShiftPatternsView from '../views/hr/ShiftPatternsView.vue';
import ShiftPatternCreate from '../views/hr/ShiftPatternCreate.vue';
import MyShiftsView from '../views/hr/MyShiftsView.vue';
import ShiftAssignmentsView from '../views/hr/ShiftAssignmentsView.vue';
import ShiftAssignmentCreate from '../views/hr/ShiftAssignmentCreate.vue';
import ShiftAssignPlanner from '../views/hr/ShiftAssignPlanner.vue';
import AttendanceView from '../views/hr/AttendanceView.vue';
import AttendanceDayDetail from '../views/hr/AttendanceDayDetail.vue';
import MyAttendanceView from '../views/hr/MyAttendanceView.vue';
import BiometricDevicesView from '../views/hr/BiometricDevicesView.vue';
import DeviceCreate from '../views/hr/DeviceCreate.vue';
import OvertimeRequestsView from '../views/hr/OvertimeRequestsView.vue';
import OvertimeRequestCreate from '../views/hr/OvertimeRequestCreate.vue';
import ShiftSwapsView from '../views/hr/ShiftSwapsView.vue';
import ShiftSwapCreate from '../views/hr/ShiftSwapCreate.vue';
import HolidaysView from '../views/hr/HolidaysView.vue';
import HolidayCreate from '../views/hr/HolidayCreate.vue';
import EmployeeMovementsView from '../views/hr/EmployeeMovementsView.vue';
import EmployeeMovementCreate from '../views/hr/EmployeeMovementCreate.vue';
import EmployeeMovementDetail from '../views/hr/EmployeeMovementDetail.vue';
import EmployeeMovementsAdminView from '../views/hr/EmployeeMovementsAdminView.vue';
import LeaveRequestsView from '../views/hr/LeaveRequestsView.vue';
import LeaveRequestCreate from '../views/hr/LeaveRequestCreate.vue';
import LeaveRequestDetail from '../views/hr/LeaveRequestDetail.vue';
import LeaveApprovalsView from '../views/hr/LeaveApprovalsView.vue';
import LeaveAllocationsView from '../views/hr/LeaveAllocationsView.vue';
import LeaveAllocationCreate from '../views/hr/LeaveAllocationCreate.vue';
import LeaveAllocationDetail from '../views/hr/LeaveAllocationDetail.vue';
import LeaveBalancesView from '../views/hr/LeaveBalancesView.vue';
import LeaveEncashmentsView from '../views/hr/LeaveEncashmentsView.vue';
import LeaveEncashmentCreate from '../views/hr/LeaveEncashmentCreate.vue';
import LeaveEncashmentDetail from '../views/hr/LeaveEncashmentDetail.vue';
import LeavePoliciesView from '../views/hr/LeavePoliciesView.vue';
import LeavePolicyCreate from '../views/hr/LeavePolicyCreate.vue';
import LeavePolicyDetail from '../views/hr/LeavePolicyDetail.vue';
import LeaveTypesView from '../views/hr/LeaveTypesView.vue';
import LeaveSetupView from '../views/hr/LeaveSetupView.vue';
import LeaveTypeCreate from '../views/hr/LeaveTypeCreate.vue';
import EmployeeSeparationsView from '../views/hr/EmployeeSeparationsView.vue';
import EmployeeSeparationCreate from '../views/hr/EmployeeSeparationCreate.vue';
import EmployeeSeparationDetail from '../views/hr/EmployeeSeparationDetail.vue';
import ExitClearanceView from '../views/hr/ExitClearanceView.vue';
import FinalSettlementsView from '../views/hr/FinalSettlementsView.vue';
import EmployeeLettersView from '../views/hr/EmployeeLettersView.vue';
import LetterTemplatesView from '../views/hr/LetterTemplatesView.vue';
import HRServiceRequestsView from '../views/hr/HRServiceRequestsView.vue';
import HRServiceRequestCreate from '../views/hr/HRServiceRequestCreate.vue';
import HRServiceAgreementsView from '../views/hr/HRServiceAgreementsView.vue';
import HRServiceAgreementCreate from '../views/hr/HRServiceAgreementCreate.vue';
import ClientAssignmentsView from '../views/hr/ClientAssignmentsView.vue';
import ClientAssignmentCreate from '../views/hr/ClientAssignmentCreate.vue';
import ProcurementDashboardView from '../views/procurement/ProcurementDashboardView.vue';
import ProcurementCategoriesView from '../views/procurement/ProcurementCategoriesView.vue';
import ProcurementCategoryCreate from '../views/procurement/ProcurementCategoryCreate.vue';
import ProcurementUnitsView from '../views/procurement/ProcurementUnitsView.vue';
import ProcurementUnitCreate from '../views/procurement/ProcurementUnitCreate.vue';
import ProcurementMethodsView from '../views/procurement/ProcurementMethodsView.vue';
import ProcurementMethodCreate from '../views/procurement/ProcurementMethodCreate.vue';
import ProcurementApprovalRoutesView from '../views/procurement/ProcurementApprovalRoutesView.vue';
import ProcurementApprovalRouteCreate from '../views/procurement/ProcurementApprovalRouteCreate.vue';
import ProcurementAssignmentRulesView from '../views/procurement/ProcurementAssignmentRulesView.vue';
import ProcurementAssignmentRuleCreate from '../views/procurement/ProcurementAssignmentRuleCreate.vue';
import ProcurementApprovalDelegationCreate from '../views/procurement/ProcurementApprovalDelegationCreate.vue';
import ProcurementRoutingRulesView from '../views/procurement/ProcurementRoutingRulesView.vue';
import ProcurementCommitteeMandatesView from '../views/procurement/ProcurementCommitteeMandatesView.vue';
import ProcurementCommitteeMandateCreate from '../views/procurement/ProcurementCommitteeMandateCreate.vue';
import ProcurementTolerancesView from '../views/procurement/ProcurementTolerancesView.vue';
import ReceiptToleranceRuleCreate from '../views/procurement/ReceiptToleranceRuleCreate.vue';
import MatchingToleranceRuleCreate from '../views/procurement/MatchingToleranceRuleCreate.vue';
import ProcurementPlansView from '../views/procurement/ProcurementPlansView.vue';
import ProcurementPlanCreate from '../views/procurement/ProcurementPlanCreate.vue';
import ProcurementPlanDetail from '../views/procurement/ProcurementPlanDetail.vue';
import SupplierRegistrationsView from '../views/procurement/SupplierRegistrationsView.vue';
import SupplierRegistrationCreate from '../views/procurement/SupplierRegistrationCreate.vue';
import SupplierRegistrationDetail from '../views/procurement/SupplierRegistrationDetail.vue';
import SuppliersView from '../views/procurement/SuppliersView.vue';
import SupplierDetail from '../views/procurement/SupplierDetail.vue';
import SupplierPerformanceSetupView from '../views/procurement/SupplierPerformanceSetupView.vue';
import SupplierPerformanceCriteriaSetCreate from '../views/procurement/SupplierPerformanceCriteriaSetCreate.vue';
import SupplierRatingBandSetCreate from '../views/procurement/SupplierRatingBandSetCreate.vue';
import SupplierScorecardsView from '../views/procurement/SupplierScorecardsView.vue';
import SupplierScorecardCreate from '../views/procurement/SupplierScorecardCreate.vue';
import SupplierScorecardDetail from '../views/procurement/SupplierScorecardDetail.vue';
import SupplierImprovementActionsView from '../views/procurement/SupplierImprovementActionsView.vue';
import SupplierImprovementActionCreate from '../views/procurement/SupplierImprovementActionCreate.vue';
import SupplierImprovementActionDetail from '../views/procurement/SupplierImprovementActionDetail.vue';
import PurchaseRequisitionsView from '../views/procurement/PurchaseRequisitionsView.vue';
import PurchaseRequisitionCreate from '../views/procurement/PurchaseRequisitionCreate.vue';
import PurchaseRequisitionDetail from '../views/procurement/PurchaseRequisitionDetail.vue';
import DemandConsolidationsView from '../views/procurement/DemandConsolidationsView.vue';
import DemandConsolidationCreate from '../views/procurement/DemandConsolidationCreate.vue';
import DemandConsolidationDetail from '../views/procurement/DemandConsolidationDetail.vue';
import ProcurementPolicyExceptionsView from '../views/procurement/ProcurementPolicyExceptionsView.vue';
import ProcurementPolicyExceptionCreate from '../views/procurement/ProcurementPolicyExceptionCreate.vue';
import ProcurementPolicyExceptionDetail from '../views/procurement/ProcurementPolicyExceptionDetail.vue';
import PerformancePeriodsView from '../views/pms/PerformancePeriodsView.vue';
import PerformancePeriodCreate from '../views/pms/PerformancePeriodCreate.vue';
import PerformancePeriodDetail from '../views/pms/PerformancePeriodDetail.vue';
import ScorecardsView from '../views/pms/ScorecardsView.vue';
import ScorecardCreate from '../views/pms/ScorecardCreate.vue';
import ScorecardDetail from '../views/pms/ScorecardDetail.vue';
import PerformanceAgreementsView from '../views/pms/PerformanceAgreementsView.vue';
import PerformanceAgreementCreate from '../views/pms/PerformanceAgreementCreate.vue';
import PerformanceAgreementDetail from '../views/pms/PerformanceAgreementDetail.vue';
import ActionPlansView from '../views/pms/ActionPlansView.vue';
import ActionPlanCreate from '../views/pms/ActionPlanCreate.vue';
import MeasureActualsView from '../views/pms/MeasureActualsView.vue';
import MeasureActualCreate from '../views/pms/MeasureActualCreate.vue';
import MeasureActualDetail from '../views/pms/MeasureActualDetail.vue';
import ProgressReportsView from '../views/pms/ProgressReportsView.vue';
import ProgressReportCreate from '../views/pms/ProgressReportCreate.vue';
import ProgressReportDetail from '../views/pms/ProgressReportDetail.vue';
import PerformanceReviewsView from '../views/pms/PerformanceReviewsView.vue';
import PerformanceReviewCreate from '../views/pms/PerformanceReviewCreate.vue';
import PerformanceReviewDetail from '../views/pms/PerformanceReviewDetail.vue';
import MonthlyResultsView from '../views/pms/MonthlyResultsView.vue';
import MonthlyResultCreate from '../views/pms/MonthlyResultCreate.vue';
import PerformanceFeedbackView from '../views/pms/PerformanceFeedbackView.vue';
import PerformanceFeedbackCreate from '../views/pms/PerformanceFeedbackCreate.vue';
import PerformanceTeamsView from '../views/pms/PerformanceTeamsView.vue';
import PerformanceTeamCreate from '../views/pms/PerformanceTeamCreate.vue';
import PerformanceTeamDetail from '../views/pms/PerformanceTeamDetail.vue';
import StakeholderGroupsView from '../views/pms/StakeholderGroupsView.vue';
import StakeholderGroupCreate from '../views/pms/StakeholderGroupCreate.vue';
import StakeholderGroupDetail from '../views/pms/StakeholderGroupDetail.vue';
import MonitoringSetupView from '../views/pms/MonitoringSetupView.vue';
import RatingScalesView from '../views/pms/RatingScalesView.vue';
import RatingScaleCreate from '../views/pms/RatingScaleCreate.vue';
import RatingScaleDetail from '../views/pms/RatingScaleDetail.vue';
import RatingLevelSetsView from '../views/pms/RatingLevelSetsView.vue';
import RatingLevelSetCreate from '../views/pms/RatingLevelSetCreate.vue';
import RatingLevelSetDetail from '../views/pms/RatingLevelSetDetail.vue';
import EvaluationCriteriaSetsView from '../views/pms/EvaluationCriteriaSetsView.vue';
import EvaluationCriteriaSetCreate from '../views/pms/EvaluationCriteriaSetCreate.vue';
import EvaluationCriteriaSetDetail from '../views/pms/EvaluationCriteriaSetDetail.vue';
import EvaluationSchemesView from '../views/pms/EvaluationSchemesView.vue';
import EvaluationSchemeCreate from '../views/pms/EvaluationSchemeCreate.vue';
import EvaluationSchemeDetail from '../views/pms/EvaluationSchemeDetail.vue';
import PerformanceSurveysView from '../views/pms/PerformanceSurveysView.vue';
import PerformanceSurveyCreate from '../views/pms/PerformanceSurveyCreate.vue';
import PerformanceSurveyDetail from '../views/pms/PerformanceSurveyDetail.vue';
import EvaluationExceptionsView from '../views/pms/EvaluationExceptionsView.vue';
import SpecialCaseCreate from '../views/pms/SpecialCaseCreate.vue';
import SpecialCaseDetail from '../views/pms/SpecialCaseDetail.vue';
import ExtensionRequestDetail from '../views/pms/ExtensionRequestDetail.vue';
import ScorecardEvaluationsView from '../views/pms/ScorecardEvaluationsView.vue';
import ScorecardEvaluationCreate from '../views/pms/ScorecardEvaluationCreate.vue';
import ScorecardEvaluationDetail from '../views/pms/ScorecardEvaluationDetail.vue';
import AppraisalCalibrationsView from '../views/pms/AppraisalCalibrationsView.vue';
import AppraisalCalibrationDetail from '../views/pms/AppraisalCalibrationDetail.vue';
import AppraisalsView from '../views/pms/AppraisalsView.vue';
import AppraisalCreate from '../views/pms/AppraisalCreate.vue';
import AppraisalDetail from '../views/pms/AppraisalDetail.vue';
import AnnualAppraisalSummariesView from '../views/pms/AnnualAppraisalSummariesView.vue';
import AnnualSummaryDetail from '../views/pms/AnnualSummaryDetail.vue';
import OutcomeRulesView from '../views/pms/OutcomeRulesView.vue';
import OutcomeRulesCreate from '../views/pms/OutcomeRulesCreate.vue';
import FormTemplateCreate from '../views/pms/FormTemplateCreate.vue';
import FormTemplateDetail from '../views/pms/FormTemplateDetail.vue';
import { pmsD1Routes } from '../views/pms/d1/routes';
import RfqsView from '../views/procurement/RfqsView.vue';
import RfqCreate from '../views/procurement/RfqCreate.vue';
import RfqDetail from '../views/procurement/RfqDetail.vue';
import SupplierQuotationsView from '../views/procurement/SupplierQuotationsView.vue';
import SupplierQuotationCreate from '../views/procurement/SupplierQuotationCreate.vue';
import SupplierQuotationDetail from '../views/procurement/SupplierQuotationDetail.vue';
import AwardRecommendationsView from '../views/procurement/AwardRecommendationsView.vue';
import AwardRecommendationCreate from '../views/procurement/AwardRecommendationCreate.vue';
import AwardRecommendationDetail from '../views/procurement/AwardRecommendationDetail.vue';
import EvaluationCriteriaView from '../views/procurement/EvaluationCriteriaView.vue';
import EvaluationCriterionCreate from '../views/procurement/EvaluationCriterionCreate.vue';
import SupplierPortalView from '../views/procurement/SupplierPortalView.vue';
import SupplierPortalTenderDetail from '../views/procurement/SupplierPortalTenderDetail.vue';
import SupplierPortalWorkspaceView from '../views/procurement/SupplierPortalWorkspaceView.vue';
import SupplierPortalDeliveryNoticeCreate from '../views/procurement/SupplierPortalDeliveryNoticeCreate.vue';
import SupplierPortalPriceListCreate from '../views/procurement/SupplierPortalPriceListCreate.vue';
import ProcurementPeriodLocksView from '../views/procurement/ProcurementPeriodLocksView.vue';
import ProcurementPeriodLockCreate from '../views/procurement/ProcurementPeriodLockCreate.vue';
import ProcurementPeriodLockDetail from '../views/procurement/ProcurementPeriodLockDetail.vue';
import PurchaseOrdersView from '../views/procurement/PurchaseOrdersView.vue';
import PurchaseOrderCreate from '../views/procurement/PurchaseOrderCreate.vue';
import PurchaseOrderDetail from '../views/procurement/PurchaseOrderDetail.vue';
import FrameworkAgreementsView from '../views/procurement/FrameworkAgreementsView.vue';
import FrameworkAgreementCreate from '../views/procurement/FrameworkAgreementCreate.vue';
import FrameworkAgreementDetail from '../views/procurement/FrameworkAgreementDetail.vue';
import DeliveryNoticesView from '../views/procurement/DeliveryNoticesView.vue';
import DeliveryNoticeCreate from '../views/procurement/DeliveryNoticeCreate.vue';
import DeliveryNoticeDetail from '../views/procurement/DeliveryNoticeDetail.vue';
import GoodsReceiptsView from '../views/procurement/GoodsReceiptsView.vue';
import GoodsReceiptCreate from '../views/procurement/GoodsReceiptCreate.vue';
import GoodsReceiptDetail from '../views/procurement/GoodsReceiptDetail.vue';
import GoodsInspectionsView from '../views/procurement/GoodsInspectionsView.vue';
import GoodsInspectionCreate from '../views/procurement/GoodsInspectionCreate.vue';
import GoodsInspectionDetail from '../views/procurement/GoodsInspectionDetail.vue';
import InspectionChecklistCreate from '../views/procurement/InspectionChecklistCreate.vue';
import ServiceAcceptancesView from '../views/procurement/ServiceAcceptancesView.vue';
import ServiceAcceptanceCreate from '../views/procurement/ServiceAcceptanceCreate.vue';
import ServiceAcceptanceDetail from '../views/procurement/ServiceAcceptanceDetail.vue';
import SupplierReturnsView from '../views/procurement/SupplierReturnsView.vue';
import SupplierReturnCreate from '../views/procurement/SupplierReturnCreate.vue';
import SupplierReturnDetail from '../views/procurement/SupplierReturnDetail.vue';
import ProcurementContractsView from '../views/procurement/ProcurementContractsView.vue';
import ProcurementContractCreate from '../views/procurement/ProcurementContractCreate.vue';
import ProcurementContractDetail from '../views/procurement/ProcurementContractDetail.vue';
import ProcurementClauseCreate from '../views/procurement/ProcurementClauseCreate.vue';
import SupplierGuaranteesView from '../views/procurement/SupplierGuaranteesView.vue';
import SupplierGuaranteeCreate from '../views/procurement/SupplierGuaranteeCreate.vue';
import SupplierGuaranteeDetail from '../views/procurement/SupplierGuaranteeDetail.vue';
import SupplierClaimsView from '../views/procurement/SupplierClaimsView.vue';
import SupplierClaimCreate from '../views/procurement/SupplierClaimCreate.vue';
import SupplierClaimDetail from '../views/procurement/SupplierClaimDetail.vue';
import ImportShipmentsView from '../views/procurement/ImportShipmentsView.vue';
import ImportShipmentCreate from '../views/procurement/ImportShipmentCreate.vue';
import ImportShipmentDetail from '../views/procurement/ImportShipmentDetail.vue';
import SupplierInvoicesView from '../views/procurement/SupplierInvoicesView.vue';
import SupplierInvoiceCreate from '../views/procurement/SupplierInvoiceCreate.vue';
import SupplierInvoiceDetail from '../views/procurement/SupplierInvoiceDetail.vue';
import InvoiceMatchesView from '../views/procurement/InvoiceMatchesView.vue';
import InvoiceMatchDetail from '../views/procurement/InvoiceMatchDetail.vue';
import ApHandoversView from '../views/procurement/ApHandoversView.vue';
import ApHandoverDetail from '../views/procurement/ApHandoverDetail.vue';
import EntityTypesView from '../views/company-setup/EntityTypesView.vue';
import EntitiesView from '../views/company-setup/EntitiesView.vue';
import EntityCreate from '../views/company-setup/EntityCreate.vue';
import EntityDetail from '../views/company-setup/EntityDetail.vue';
import { activePortalSupplierId } from '../views/procurement/supplierPortalData';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      name: 'home',
      component: Home,
      meta: { noSidebar: true }
    },
    {
      path: '/home',
      redirect: '/'
    },
    {
      path: '/inventory',
      redirect: '/inventory/stock-summary'
    },
    {
      path: '/inventory/stock-summary',
      name: 'stockSummary',
      component: StockSummary
    },
    {
      path: '/stock-summary',
      redirect: '/inventory/stock-summary'
    },
    {
      path: '/stock-ledger',
      redirect: '/inventory/stock-summary'
    },
    {
      path: '/company-setup',
      redirect: '/company-setup/entities'
    },
    {
      path: '/company-setup/entity-types',
      name: 'companySetupEntityTypes',
      component: EntityTypesView
    },
    {
      path: '/company-setup/entities',
      name: 'companySetupEntities',
      component: EntitiesView
    },
    {
      path: '/company-setup/entities/create',
      name: 'companySetupEntityCreate',
      component: EntityCreate
    },
    {
      path: '/company-setup/entities/:id',
      name: 'companySetupEntityDetail',
      component: EntityDetail
    },
    {
      path: '/company-setup/entities/:id/edit',
      name: 'companySetupEntityEdit',
      component: EntityCreate
    },
    {
      path: '/procurement',
      redirect: '/procurement/dashboard'
    },
    {
      path: '/procurement/dashboard',
      name: 'procurementDashboard',
      component: ProcurementDashboardView
    },
    // Human Resources (HR) Module Routes
    {
      path: '/hr',
      redirect: '/hr/employees'
    },
    {
      path: '/hr/employees',
      name: 'hrEmployees',
      component: EmployeeProfile
    },
    {
      path: '/hr/employees/create',
      name: 'hrEmployeeCreate',
      component: EmployeeCreate
    },
    {
      path: '/hr/movements',
      name: 'hrEmployeeMovements',
      component: EmployeeMovementsView
    },
    {
      path: '/hr/movements/admin',
      redirect: '/hr/movements'
    },
    {
      path: '/hr/movements/create',
      name: 'hrEmployeeMovementCreate',
      component: EmployeeMovementCreate
    },
    {
      path: '/hr/movements/:id',
      name: 'hrEmployeeMovementDetail',
      component: EmployeeMovementDetail
    },
    {
      path: '/hr/leave-requests',
      name: 'hrLeaveRequests',
      component: LeaveRequestsView
    },
    {
      path: '/hr/leave-requests/create',
      name: 'hrLeaveRequestCreate',
      component: LeaveRequestCreate
    },
    {
      path: '/hr/leave-requests/:id',
      name: 'hrLeaveRequestDetail',
      component: LeaveRequestDetail
    },
    {
      path: '/hr/leave-approvals',
      redirect: '/hr/leave-requests'
    },
    {
      path: '/hr/leave-allocations',
      name: 'hrLeaveAllocations',
      component: LeaveAllocationsView
    },
    {
      path: '/hr/leave-allocations/create',
      name: 'hrLeaveAllocationCreate',
      component: LeaveAllocationCreate
    },
    {
      path: '/hr/leave-allocations/:id',
      name: 'hrLeaveAllocationDetail',
      component: LeaveAllocationDetail
    },
    {
      path: '/hr/leave-balances',
      name: 'hrLeaveBalances',
      component: LeaveBalancesView
    },
    {
      path: '/hr/leave-encashments',
      name: 'hrLeaveEncashments',
      component: LeaveEncashmentsView
    },
    {
      path: '/hr/leave-encashments/create',
      name: 'hrLeaveEncashmentCreate',
      component: LeaveEncashmentCreate
    },
    {
      path: '/hr/leave-encashments/:id',
      name: 'hrLeaveEncashmentDetail',
      component: LeaveEncashmentDetail
    },
    {
      path: '/hr/leave-setup',
      redirect: '/hr/leave-policies'
    },
    {
      path: '/hr/leave-policies',
      name: 'hrLeavePolicies',
      component: LeavePoliciesView
    },
    {
      path: '/hr/leave-policies/create',
      name: 'hrLeavePolicyCreate',
      component: LeavePolicyCreate
    },
    {
      path: '/hr/leave-policies/:id',
      name: 'hrLeavePolicyDetail',
      component: LeavePolicyDetail
    },
    {
      path: '/hr/leave-types',
      name: 'hrLeaveTypes',
      component: LeaveTypesView
    },
    {
      path: '/hr/leave-types/create',
      name: 'hrLeaveTypeCreate',
      component: LeaveTypeCreate
    },
    {
      path: '/hr/org-structures',
      name: 'hrOrgStructures',
      component: OrgStructuresView
    },
    {
      path: '/hr/org-structures/create',
      name: 'hrOrgStructureCreate',
      component: OrgStructureCreate
    },
    {
      path: '/hr/org-units',
      redirect: '/hr/org-structures'
    },
    {
      path: '/hr/salary-scales',
      name: 'hrSalaryScales',
      component: SalaryScalesView
    },
    {
      path: '/hr/salary-scales/create',
      name: 'hrSalaryScaleCreate',
      component: SalaryScaleCreate
    },
    {
      path: '/hr/salary-scales/:id',
      name: 'hrSalaryScaleDetail',
      component: SalaryScaleDetail
    },
    // Redirects from old routes
    {
      path: '/hr/salary-matrices',
      redirect: '/hr/salary-scales'
    },
    {
      path: '/hr/salary-matrices/create',
      redirect: '/hr/salary-scales/create'
    },
    {
      path: '/hr/job-grades',
      redirect: '/hr/salary-scales'
    },
    {
      path: '/hr/job-grades/create',
      redirect: '/hr/salary-scales/create'
    },
    {
      path: '/hr/job-positions',
      name: 'hrJobPositions',
      component: JobPositionsView
    },
    {
      path: '/hr/job-positions/create',
      name: 'hrJobPositionCreate',
      component: JobPositionCreate
    },
    {
      path: '/hr/job-titles',
      name: 'hrJobTitles',
      component: JobTitlesView
    },
    {
      path: '/hr/job-titles/create',
      name: 'hrJobTitleCreate',
      component: JobTitleCreate
    },
    {
      path: '/hr/job-levels',
      name: 'hrJobLevels',
      component: JobLevelsView
    },
    {
      path: '/hr/headcount-planning',
      name: 'hrHeadcountPlanning',
      component: HeadcountPlanningView
    },
    {
      path: '/hr/headcount-planning/create',
      name: 'hrHeadcountPlanCreate',
      component: HeadcountPlanCreate
    },
    {
      path: '/hr/headcount-planning/:id',
      name: 'hrHeadcountPlanDetail',
      component: HeadcountPlanCreate
    },
    {
      path: '/hr/headcount-monitoring',
      name: 'hrHeadcountMonitoring',
      component: HeadcountMonitoringView
    },
    // Redirects from legacy headcount-budgets route
    {
      path: '/hr/headcount-budgets',
      redirect: '/hr/headcount-planning'
    },
    {
      path: '/hr/headcount-budgets/create',
      redirect: '/hr/headcount-planning/create'
    },
    {
      path: '/hr/fields-of-study',
      name: 'hrFieldsOfStudy',
      component: FieldsOfStudyView
    },
    {
      path: '/hr/institutions',
      name: 'hrInstitutions',
      component: InstitutionsView
    },
    {
      path: '/hr/committees',
      name: 'hrCommittees',
      component: CommitteesView
    },
    {
      path: '/hr/committees/create',
      name: 'hrCommitteeCreate',
      component: CommitteeCreate
    },
    {
      path: '/hr/work-calendars',
      redirect: '/hr/calendar'
    },
    {
      path: '/hr/work-calendars/create',
      redirect: '/hr/calendar'
    },
    {
      path: '/hr/work-calendars/:id',
      redirect: '/hr/calendar'
    },
    {
      path: '/hr/calendar',
      name: 'hrCalendar',
      component: CalendarView
    },
    {
      path: '/hr/shifts',
      redirect: '/hr/calendar'
    },
    {
      path: '/hr/shifts/create',
      redirect: '/hr/calendar'
    },
    {
      path: '/hr/shift-patterns',
      name: 'hrShiftPatterns',
      component: ShiftPatternsView
    },
    {
      path: '/hr/shift-patterns/create',
      name: 'hrShiftPatternCreate',
      component: ShiftPatternCreate
    },
    {
      path: '/hr/my-shifts',
      redirect: '/hr/calendar'
    },
    {
      path: '/hr/shift-assignments',
      redirect: '/hr/calendar'
    },
    {
      path: '/hr/shift-assignments/create',
      redirect: '/hr/calendar'
    },
    {
      path: '/hr/shift-assignments/assign',
      redirect: '/hr/calendar'
    },
    {
      path: '/hr/my-attendance',
      redirect: '/hr/attendance'
    },
    {
      path: '/hr/attendance',
      name: 'hrAttendance',
      component: AttendanceView
    },
    {
      path: '/hr/attendance/:id',
      name: 'hrAttendanceDayDetail',
      component: AttendanceDayDetail
    },
    {
      path: '/hr/attendance-devices',
      redirect: '/hr/attendance'
    },
    {
      path: '/hr/attendance-devices/create',
      redirect: '/hr/attendance'
    },
    {
      path: '/hr/overtime-requests',
      redirect: '/hr/calendar'
    },
    {
      path: '/hr/overtime-requests/create',
      redirect: '/hr/calendar'
    },
    {
      path: '/hr/shift-roster',
      redirect: '/hr/calendar'
    },
    {
      path: '/hr/shift-swaps',
      name: 'hrShiftSwaps',
      component: ShiftSwapsView
    },
    {
      path: '/hr/shift-swaps/create',
      name: 'hrShiftSwapCreate',
      component: ShiftSwapCreate
    },
    {
      path: '/hr/holidays',
      redirect: '/hr/calendar'
    },
    {
      path: '/hr/holidays/create',
      redirect: '/hr/calendar'
    },
    {
      path: '/hr/separations',
      name: 'hrEmployeeSeparations',
      component: EmployeeSeparationsView
    },
    {
      path: '/hr/separations/create',
      name: 'hrEmployeeSeparationCreate',
      component: EmployeeSeparationCreate
    },
    {
      path: '/hr/separations/:id',
      name: 'hrEmployeeSeparationDetail',
      component: EmployeeSeparationDetail
    },
    {
      path: '/hr/exit-clearance',
      name: 'hrExitClearance',
      component: ExitClearanceView
    },
    {
      path: '/hr/final-settlements',
      name: 'hrFinalSettlements',
      component: FinalSettlementsView
    },
    // Letters, Announcements & Employee Services (Section 13)
    {
      path: '/hr/letters',
      name: 'hrEmployeeLetters',
      component: EmployeeLettersView
    },
    {
      path: '/hr/employee-letters',
      redirect: '/hr/letters'
    },
    {
      path: '/hr/letter-templates',
      name: 'hrLetterTemplates',
      component: LetterTemplatesView
    },
    {
      path: '/hr/service-requests',
      name: 'hrServiceRequests',
      component: HRServiceRequestsView
    },
    {
      path: '/hr/service-requests/create',
      name: 'hrServiceRequestCreate',
      component: HRServiceRequestCreate
    },
    {
      path: '/hr/service-requests/:id/edit',
      name: 'hrServiceRequestEdit',
      component: HRServiceRequestCreate
    },
    // Multi-entity Workforce (Section 19)
    {
      path: '/hr/service-agreements',
      name: 'hrServiceAgreements',
      component: HRServiceAgreementsView
    },
    {
      path: '/hr/service-agreements/create',
      name: 'hrServiceAgreementCreate',
      component: HRServiceAgreementCreate
    },
    {
      path: '/hr/service-agreements/:id/edit',
      name: 'hrServiceAgreementEdit',
      component: HRServiceAgreementCreate
    },
    {
      path: '/hr/client-assignments',
      name: 'hrClientAssignments',
      component: ClientAssignmentsView
    },
    {
      path: '/hr/client-assignments/create',
      name: 'hrClientAssignmentCreate',
      component: ClientAssignmentCreate
    },
    {
      path: '/hr/client-assignments/:id/edit',
      name: 'hrClientAssignmentEdit',
      component: ClientAssignmentCreate
    },
    {
      path: '/procurement/categories',
      name: 'procurementCategories',
      component: ProcurementCategoriesView
    },
    {
      path: '/procurement/categories/create',
      name: 'procurementCategoryCreate',
      component: ProcurementCategoryCreate
    },
    {
      path: '/procurement/units',
      name: 'procurementUnits',
      component: ProcurementUnitsView
    },
    {
      path: '/procurement/units/create',
      name: 'procurementUnitCreate',
      component: ProcurementUnitCreate
    },
    {
      path: '/procurement/methods',
      name: 'procurementMethods',
      component: ProcurementMethodsView
    },
    {
      path: '/procurement/methods/create',
      name: 'procurementMethodCreate',
      component: ProcurementMethodCreate
    },
    {
      path: '/procurement/thresholds',
      redirect: '/procurement/methods'
    },
    {
      path: '/procurement/routing-rules',
      name: 'procurementRoutingRules',
      component: ProcurementRoutingRulesView
    },
    {
      path: '/procurement/approval-routes',
      redirect: '/procurement/routing-rules?tab=approval'
    },
    {
      path: '/procurement/approval-routes/create',
      name: 'procurementApprovalRouteCreate',
      component: ProcurementApprovalRouteCreate
    },
    {
      path: '/procurement/approval-routes/:id/edit',
      name: 'procurementApprovalRouteEdit',
      component: ProcurementApprovalRouteCreate
    },
    {
      path: '/procurement/assignment-rules',
      redirect: '/procurement/routing-rules?tab=assignment'
    },
    {
      path: '/procurement/assignment-rules/create',
      name: 'procurementAssignmentRuleCreate',
      component: ProcurementAssignmentRuleCreate
    },
    {
      path: '/procurement/assignment-rules/:id/edit',
      name: 'procurementAssignmentRuleEdit',
      component: ProcurementAssignmentRuleCreate
    },
    {
      path: '/procurement/delegations',
      redirect: '/procurement/routing-rules?tab=delegations'
    },
    {
      path: '/procurement/delegations/create',
      name: 'procurementApprovalDelegationCreate',
      component: ProcurementApprovalDelegationCreate
    },
    {
      path: '/procurement/delegations/:id/edit',
      name: 'procurementApprovalDelegationEdit',
      component: ProcurementApprovalDelegationCreate
    },
    {
      path: '/procurement/committee-mandates',
      name: 'procurementCommitteeMandates',
      component: ProcurementCommitteeMandatesView
    },
    {
      path: '/procurement/committee-mandates/create',
      name: 'procurementCommitteeMandateCreate',
      component: ProcurementCommitteeMandateCreate
    },
    {
      path: '/procurement/committee-mandates/:id/edit',
      name: 'procurementCommitteeMandateEdit',
      component: ProcurementCommitteeMandateCreate
    },
    {
      path: '/procurement/tolerances',
      name: 'procurementTolerances',
      component: ProcurementTolerancesView
    },
    {
      path: '/procurement/receipt-tolerances',
      redirect: '/procurement/tolerances?tab=receipt'
    },
    {
      path: '/procurement/receipt-tolerances/create',
      name: 'receiptToleranceRuleCreate',
      component: ReceiptToleranceRuleCreate
    },
    {
      path: '/procurement/receipt-tolerances/:id/edit',
      name: 'receiptToleranceRuleEdit',
      component: ReceiptToleranceRuleCreate
    },
    {
      path: '/procurement/matching-tolerances',
      redirect: '/procurement/tolerances?tab=matching'
    },
    {
      path: '/procurement/matching-tolerances/create',
      name: 'matchingToleranceRuleCreate',
      component: MatchingToleranceRuleCreate
    },
    {
      path: '/procurement/matching-tolerances/:id/edit',
      name: 'matchingToleranceRuleEdit',
      component: MatchingToleranceRuleCreate
    },
    {
      path: '/procurement/plans',
      name: 'procurementPlans',
      component: ProcurementPlansView
    },
    {
      path: '/procurement/plans/create',
      name: 'procurementPlanCreate',
      component: ProcurementPlanCreate
    },
    {
      path: '/procurement/plans/:id',
      name: 'procurementPlanDetail',
      component: ProcurementPlanDetail
    },
    {
      path: '/procurement/plans/:id/edit',
      name: 'procurementPlanEdit',
      component: ProcurementPlanCreate
    },
    {
      path: '/procurement/supplier-registrations',
      name: 'supplierRegistrations',
      component: SupplierRegistrationsView
    },
    {
      path: '/procurement/supplier-registrations/create',
      name: 'supplierRegistrationCreate',
      component: SupplierRegistrationCreate
    },
    {
      path: '/procurement/supplier-registrations/:id',
      name: 'supplierRegistrationDetail',
      component: SupplierRegistrationDetail
    },
    {
      path: '/procurement/supplier-registrations/:id/edit',
      name: 'supplierRegistrationEdit',
      component: SupplierRegistrationCreate
    },
    {
      path: '/procurement/suppliers',
      name: 'suppliers',
      component: SuppliersView
    },
    {
      path: '/procurement/suppliers/:id',
      name: 'supplierDetail',
      component: SupplierDetail
    },
    {
      path: '/procurement/suppliers/:id/update',
      name: 'supplierUpdate',
      component: SupplierRegistrationCreate
    },
    {
      path: '/procurement/performance-setup',
      name: 'supplierPerformanceSetup',
      component: SupplierPerformanceSetupView
    },
    {
      path: '/procurement/performance-setup/criteria/create',
      name: 'supplierPerformanceCriteriaSetCreate',
      component: SupplierPerformanceCriteriaSetCreate
    },
    {
      path: '/procurement/performance-setup/criteria/edit',
      name: 'supplierPerformanceCriteriaSetEdit',
      component: SupplierPerformanceCriteriaSetCreate
    },
    {
      path: '/procurement/performance-setup/bands/create',
      name: 'supplierRatingBandSetCreate',
      component: SupplierRatingBandSetCreate
    },
    {
      path: '/procurement/performance-setup/bands/edit',
      name: 'supplierRatingBandSetEdit',
      component: SupplierRatingBandSetCreate
    },
    {
      path: '/procurement/scorecards',
      name: 'supplierScorecards',
      component: SupplierScorecardsView
    },
    {
      path: '/procurement/scorecards/create',
      name: 'supplierScorecardCreate',
      component: SupplierScorecardCreate
    },
    {
      path: '/procurement/scorecards/:id',
      name: 'supplierScorecardDetail',
      component: SupplierScorecardDetail
    },
    {
      path: '/procurement/scorecards/:id/edit',
      name: 'supplierScorecardEdit',
      component: SupplierScorecardCreate
    },
    {
      path: '/procurement/improvement-actions',
      name: 'supplierImprovementActions',
      component: SupplierImprovementActionsView
    },
    {
      path: '/procurement/improvement-actions/create',
      name: 'supplierImprovementActionCreate',
      component: SupplierImprovementActionCreate
    },
    {
      path: '/procurement/improvement-actions/:id',
      name: 'supplierImprovementActionDetail',
      component: SupplierImprovementActionDetail
    },
    {
      path: '/procurement/improvement-actions/:id/edit',
      name: 'supplierImprovementActionEdit',
      component: SupplierImprovementActionCreate
    },
    {
      path: '/procurement/requisitions',
      name: 'purchaseRequisitions',
      component: PurchaseRequisitionsView
    },
    {
      path: '/procurement/requisitions/create',
      name: 'purchaseRequisitionCreate',
      component: PurchaseRequisitionCreate
    },
    {
      path: '/procurement/requisitions/:id',
      name: 'purchaseRequisitionDetail',
      component: PurchaseRequisitionDetail
    },
    {
      path: '/procurement/requisitions/:id/edit',
      name: 'purchaseRequisitionEdit',
      component: PurchaseRequisitionCreate
    },
    {
      path: '/procurement/demand-consolidation',
      name: 'demandConsolidation',
      component: DemandConsolidationsView
    },
    {
      path: '/procurement/demand-consolidation/create',
      name: 'demandConsolidationCreate',
      component: DemandConsolidationCreate
    },
    {
      path: '/procurement/demand-consolidation/:id',
      name: 'demandConsolidationDetail',
      component: DemandConsolidationDetail
    },
    {
      path: '/procurement/demand-consolidation/:id/edit',
      name: 'demandConsolidationEdit',
      component: DemandConsolidationCreate
    },
    {
      path: '/procurement/policy-exceptions',
      name: 'procurementPolicyExceptions',
      component: ProcurementPolicyExceptionsView
    },
    {
      path: '/procurement/policy-exceptions/create',
      name: 'procurementPolicyExceptionCreate',
      component: ProcurementPolicyExceptionCreate
    },
    {
      path: '/procurement/policy-exceptions/:id',
      name: 'procurementPolicyExceptionDetail',
      component: ProcurementPolicyExceptionDetail
    },
    {
      path: '/procurement/policy-exceptions/:id/edit',
      name: 'procurementPolicyExceptionEdit',
      component: ProcurementPolicyExceptionCreate
    },
    {
      path: '/procurement/rfqs',
      name: 'procurementRfqs',
      component: RfqsView
    },
    {
      path: '/procurement/rfqs/create',
      name: 'procurementRfqCreate',
      component: RfqCreate
    },
    {
      path: '/procurement/rfqs/:id',
      name: 'procurementRfqDetail',
      component: RfqDetail
    },
    {
      path: '/procurement/rfqs/:id/edit',
      name: 'procurementRfqEdit',
      component: RfqCreate
    },
    {
      path: '/procurement/quotations',
      name: 'procurementQuotations',
      component: SupplierQuotationsView
    },
    {
      path: '/procurement/quotations/create',
      name: 'procurementQuotationCreate',
      component: SupplierQuotationCreate
    },
    {
      path: '/procurement/quotations/:id',
      name: 'procurementQuotationDetail',
      component: SupplierQuotationDetail
    },
    {
      path: '/procurement/quotations/:id/edit',
      name: 'procurementQuotationEdit',
      component: SupplierQuotationCreate
    },
    {
      path: '/procurement/awards',
      name: 'procurementAwards',
      component: AwardRecommendationsView
    },
    {
      path: '/procurement/awards/create',
      name: 'procurementAwardCreate',
      component: AwardRecommendationCreate
    },
    {
      path: '/procurement/awards/:id',
      name: 'procurementAwardDetail',
      component: AwardRecommendationDetail
    },
    {
      path: '/procurement/awards/:id/edit',
      name: 'procurementAwardEdit',
      component: AwardRecommendationCreate
    },
    {
      path: '/procurement/evaluation-criteria',
      name: 'procurementEvaluationCriteria',
      component: EvaluationCriteriaView
    },
    {
      path: '/procurement/evaluation-criteria/create',
      name: 'procurementEvaluationCriterionCreate',
      component: EvaluationCriterionCreate
    },
    {
      path: '/procurement/evaluation-criteria/:id/edit',
      name: 'procurementEvaluationCriterionEdit',
      component: EvaluationCriterionCreate
    },
    {
      path: '/procurement/supplier-portal',
      name: 'supplierPortal',
      component: SupplierPortalView
    },
    {
      path: '/procurement/supplier-portal/tenders/:id',
      redirect: (to) =>
        `/procurement/supplier-portal/${activePortalSupplierId.value}/tenders/${to.params.id}`
    },
    {
      path: '/procurement/supplier-portal/:supplierId',
      name: 'supplierPortalWorkspace',
      component: SupplierPortalWorkspaceView
    },
    {
      path: '/procurement/supplier-portal/:supplierId/delivery-notices/create',
      name: 'supplierPortalDeliveryNoticeCreate',
      component: SupplierPortalDeliveryNoticeCreate
    },
    {
      path: '/procurement/supplier-portal/:supplierId/price-lists/create',
      name: 'supplierPortalPriceListCreate',
      component: SupplierPortalPriceListCreate
    },
    {
      path: '/procurement/supplier-portal/:supplierId/tenders/:id',
      name: 'supplierPortalTenderDetail',
      component: SupplierPortalTenderDetail
    },
    // Section #6: Purchasing & Commitments (PRMS01-06)
    {
      path: '/procurement/orders',
      name: 'procurementOrders',
      component: PurchaseOrdersView
    },
    {
      path: '/procurement/orders/create',
      name: 'purchaseOrderCreate',
      component: PurchaseOrderCreate
    },
    {
      path: '/procurement/orders/:id',
      name: 'purchaseOrderDetail',
      component: PurchaseOrderDetail
    },
    {
      path: '/procurement/orders/:id/edit',
      name: 'purchaseOrderEdit',
      component: PurchaseOrderCreate
    },
    {
      path: '/procurement/purchase-orders/:rest(.*)*',
      redirect: (to) => {
        const rest = Array.isArray(to.params.rest) ? to.params.rest.join('/') : to.params.rest || '';
        return { path: rest ? `/procurement/orders/${rest}` : '/procurement/orders', query: to.query };
      }
    },
    {
      path: '/procurement/agreements',
      name: 'procurementAgreements',
      component: FrameworkAgreementsView
    },
    {
      path: '/procurement/agreements/create',
      name: 'frameworkAgreementCreate',
      component: FrameworkAgreementCreate
    },
    {
      path: '/procurement/agreements/:id',
      name: 'frameworkAgreementDetail',
      component: FrameworkAgreementDetail
    },
    {
      path: '/procurement/agreements/:id/edit',
      name: 'frameworkAgreementEdit',
      component: FrameworkAgreementCreate
    },
    {
      path: '/procurement/framework-agreements/:rest(.*)*',
      redirect: (to) => {
        const rest = Array.isArray(to.params.rest) ? to.params.rest.join('/') : to.params.rest || '';
        return { path: rest ? `/procurement/agreements/${rest}` : '/procurement/agreements', query: to.query };
      }
    },
    // Section #7: Receiving, Inspection & Acceptance (PRMS01-07)
    {
      path: '/procurement/delivery-notices',
      name: 'procurementDeliveryNotices',
      component: DeliveryNoticesView
    },
    {
      path: '/procurement/delivery-notices/create',
      name: 'deliveryNoticeCreate',
      component: DeliveryNoticeCreate
    },
    {
      path: '/procurement/delivery-notices/:id',
      name: 'deliveryNoticeDetail',
      component: DeliveryNoticeDetail
    },
    {
      path: '/procurement/delivery-notices/:id/edit',
      name: 'deliveryNoticeEdit',
      component: DeliveryNoticeCreate
    },
    {
      path: '/procurement/receipts',
      name: 'procurementGoodsReceipts',
      component: GoodsReceiptsView
    },
    {
      path: '/procurement/receipts/create',
      name: 'goodsReceiptCreate',
      component: GoodsReceiptCreate
    },
    {
      path: '/procurement/receipts/:id',
      name: 'goodsReceiptDetail',
      component: GoodsReceiptDetail
    },
    {
      path: '/procurement/receipts/:id/edit',
      name: 'goodsReceiptEdit',
      component: GoodsReceiptCreate
    },
    {
      path: '/procurement/goods-receipts/:rest(.*)*',
      redirect: (to) => {
        const rest = Array.isArray(to.params.rest) ? to.params.rest.join('/') : to.params.rest || '';
        return { path: rest ? `/procurement/receipts/${rest}` : '/procurement/receipts', query: to.query };
      }
    },
    {
      path: '/procurement/inspections',
      name: 'procurementQualityInspections',
      component: GoodsInspectionsView
    },
    {
      path: '/procurement/inspections/create',
      name: 'goodsInspectionCreate',
      component: GoodsInspectionCreate
    },
    {
      path: '/procurement/inspections/:id',
      name: 'goodsInspectionDetail',
      component: GoodsInspectionDetail
    },
    {
      path: '/procurement/inspections/:id/edit',
      name: 'goodsInspectionEdit',
      component: GoodsInspectionCreate
    },
    {
      path: '/procurement/inspection-checklists/create',
      name: 'inspectionChecklistCreate',
      component: InspectionChecklistCreate
    },
    {
      path: '/procurement/inspection-checklists/:id/edit',
      name: 'inspectionChecklistEdit',
      component: InspectionChecklistCreate
    },
    {
      path: '/procurement/service-acceptances',
      name: 'procurementServiceAcceptances',
      component: ServiceAcceptancesView
    },
    {
      path: '/procurement/service-acceptances/create',
      name: 'serviceAcceptanceCreate',
      component: ServiceAcceptanceCreate
    },
    {
      path: '/procurement/service-acceptances/:id',
      name: 'serviceAcceptanceDetail',
      component: ServiceAcceptanceDetail
    },
    {
      path: '/procurement/service-acceptances/:id/edit',
      name: 'serviceAcceptanceEdit',
      component: ServiceAcceptanceCreate
    },
    {
      path: '/procurement/returns',
      name: 'procurementSupplierReturns',
      component: SupplierReturnsView
    },
    {
      path: '/procurement/returns/create',
      name: 'supplierReturnCreate',
      component: SupplierReturnCreate
    },
    {
      path: '/procurement/returns/:id',
      name: 'supplierReturnDetail',
      component: SupplierReturnDetail
    },
    {
      path: '/procurement/returns/:id/edit',
      name: 'supplierReturnEdit',
      component: SupplierReturnCreate
    },
    {
      path: '/procurement/supplier-returns/:rest(.*)*',
      redirect: (to) => {
        const rest = Array.isArray(to.params.rest) ? to.params.rest.join('/') : to.params.rest || '';
        return { path: rest ? `/procurement/returns/${rest}` : '/procurement/returns', query: to.query };
      }
    },
    // Section #9: Contracts, Guarantees & Claims (PRMS01-09)
    {
      path: '/procurement/contracts',
      name: 'procurementContracts',
      component: ProcurementContractsView
    },
    {
      path: '/procurement/contracts/create',
      name: 'procurementContractCreate',
      component: ProcurementContractCreate
    },
    {
      path: '/procurement/contracts/:id',
      name: 'procurementContractDetail',
      component: ProcurementContractDetail
    },
    {
      path: '/procurement/contracts/:id/edit',
      name: 'procurementContractEdit',
      component: ProcurementContractCreate
    },
    {
      path: '/procurement/clauses/create',
      name: 'procurementClauseCreate',
      component: ProcurementClauseCreate
    },
    {
      path: '/procurement/clauses/:id/edit',
      name: 'procurementClauseEdit',
      component: ProcurementClauseCreate
    },
    {
      path: '/procurement/guarantees',
      name: 'procurementSupplierGuarantees',
      component: SupplierGuaranteesView
    },
    {
      path: '/procurement/guarantees/create',
      name: 'supplierGuaranteeCreate',
      component: SupplierGuaranteeCreate
    },
    {
      path: '/procurement/guarantees/:id',
      name: 'supplierGuaranteeDetail',
      component: SupplierGuaranteeDetail
    },
    {
      path: '/procurement/guarantees/:id/edit',
      name: 'supplierGuaranteeEdit',
      component: SupplierGuaranteeCreate
    },
    {
      path: '/procurement/claims',
      name: 'procurementSupplierClaims',
      component: SupplierClaimsView
    },
    {
      path: '/procurement/claims/create',
      name: 'supplierClaimCreate',
      component: SupplierClaimCreate
    },
    {
      path: '/procurement/claims/:id',
      name: 'supplierClaimDetail',
      component: SupplierClaimDetail
    },
    {
      path: '/procurement/claims/:id/edit',
      name: 'supplierClaimEdit',
      component: SupplierClaimCreate
    },
    // Section #10: Import Procurement & Landed Cost (PRMS01-11)
    {
      path: '/procurement/import-shipments',
      name: 'procurementImportShipments',
      component: ImportShipmentsView
    },
    {
      path: '/procurement/import-shipments/create',
      name: 'importShipmentCreate',
      component: ImportShipmentCreate
    },
    {
      path: '/procurement/import-shipments/:id',
      name: 'importShipmentDetail',
      component: ImportShipmentDetail
    },
    {
      path: '/procurement/import-shipments/:id/edit',
      name: 'importShipmentEdit',
      component: ImportShipmentCreate
    },
    // Section #8: Supplier Invoices, 3-Way Matching & AP Handover (PRMS01-08)
    {
      path: '/procurement/invoices',
      name: 'procurementSupplierInvoices',
      component: SupplierInvoicesView
    },
    {
      path: '/procurement/invoices/create',
      name: 'supplierInvoiceCreate',
      component: SupplierInvoiceCreate
    },
    {
      path: '/procurement/invoices/:id',
      name: 'supplierInvoiceDetail',
      component: SupplierInvoiceDetail
    },
    {
      path: '/procurement/invoices/:id/edit',
      name: 'supplierInvoiceEdit',
      component: SupplierInvoiceCreate
    },
    {
      path: '/procurement/invoice-matches',
      name: 'procurementInvoiceMatches',
      component: InvoiceMatchesView
    },
    {
      path: '/procurement/invoice-matches/:id',
      name: 'invoiceMatchDetail',
      component: InvoiceMatchDetail
    },
    {
      path: '/procurement/ap-handovers',
      name: 'procurementApHandovers',
      component: ApHandoversView
    },
    {
      path: '/procurement/ap-handovers/:id',
      name: 'apHandoverDetail',
      component: ApHandoverDetail
    },
    // Section #12: Procurement Period Control (PRMS01-14)
    {
      path: '/procurement/period-locks',
      name: 'procurementPeriodLocks',
      component: ProcurementPeriodLocksView
    },
    {
      path: '/procurement/period-locks/create',
      name: 'procurementPeriodLockCreate',
      component: ProcurementPeriodLockCreate
    },
    {
      path: '/procurement/period-locks/:id',
      name: 'procurementPeriodLockDetail',
      component: ProcurementPeriodLockDetail
    },
    {
      path: '/procurement/period-locks/:id/edit',
      name: 'procurementPeriodLockEdit',
      component: ProcurementPeriodLockCreate
    },
    // Legacy /portal/* redirects -> multi-supplier Procurement Supplier Portal
    {
      path: '/portal',
      redirect: '/procurement/supplier-portal'
    },
    {
      path: '/portal/accounts',
      redirect: '/procurement/supplier-portal'
    },
    {
      path: '/portal/profile',
      redirect: () => `/procurement/supplier-portal/${activePortalSupplierId.value}?tab=verification`
    },
    {
      path: '/portal/price-lists',
      redirect: () => `/procurement/supplier-portal/${activePortalSupplierId.value}?tab=price_lists`
    },
    {
      path: '/portal/delivery-notices',
      redirect: () =>
        `/procurement/supplier-portal/${activePortalSupplierId.value}?tab=orders&sub=delivery_notices`
    },
    {
      path: '/portal/returns',
      redirect: () =>
        `/procurement/supplier-portal/${activePortalSupplierId.value}?tab=orders&sub=returns`
    },
    {
      path: '/portal/tenders',
      redirect: () => `/procurement/supplier-portal/${activePortalSupplierId.value}?tab=sourcing`
    },
    {
      path: '/portal/tenders/:id',
      redirect: (to) =>
        `/procurement/supplier-portal/${activePortalSupplierId.value}/tenders/${to.params.id}`
    },

    // ── PMS Module (HR Section 14.5 — Performance Periods & Scorecards) ──
    {
      path: '/pms',
      redirect: '/pms/periods'
    },
    {
      path: '/pms/periods',
      name: 'pmsPeriods',
      component: PerformancePeriodsView
    },
    {
      path: '/pms/periods/create',
      name: 'pmsPeriodCreate',
      component: PerformancePeriodCreate
    },
    {
      path: '/pms/periods/:id',
      name: 'pmsPeriodDetail',
      component: PerformancePeriodDetail
    },
    {
      path: '/pms/periods/:id/edit',
      name: 'pmsPeriodEdit',
      component: PerformancePeriodCreate
    },
    {
      path: '/pms/scorecards',
      name: 'pmsScorecards',
      component: ScorecardsView
    },
    {
      path: '/pms/scorecards/create',
      name: 'pmsScorecardCreate',
      component: ScorecardCreate
    },
    {
      path: '/pms/scorecards/:id',
      name: 'pmsScorecardDetail',
      component: ScorecardDetail
    },
    {
      path: '/pms/scorecards/:id/edit',
      name: 'pmsScorecardEdit',
      component: ScorecardCreate
    },
    {
      path: '/pms/agreements',
      name: 'pmsAgreements',
      component: PerformanceAgreementsView
    },
    {
      path: '/pms/agreements/create',
      name: 'pmsAgreementCreate',
      component: PerformanceAgreementCreate
    },
    {
      path: '/pms/agreements/:id',
      name: 'pmsAgreementDetail',
      component: PerformanceAgreementDetail
    },
    {
      path: '/pms/agreements/:id/edit',
      name: 'pmsAgreementEdit',
      component: PerformanceAgreementCreate
    },
    {
      path: '/pms/action-plans',
      name: 'pmsActionPlans',
      component: ActionPlansView
    },
    {
      path: '/pms/action-plans/create',
      name: 'pmsActionPlanCreate',
      component: ActionPlanCreate
    },
    {
      // An activity opens in a popup over the list
      path: '/pms/action-plans/:id',
      redirect: (to) => ({ path: '/pms/action-plans', query: { activity: to.params.id } })
    },
    {
      path: '/pms/action-plans/:id/edit',
      name: 'pmsActionPlanEdit',
      component: ActionPlanCreate
    },
    {
      path: '/pms/measure-actuals',
      name: 'pmsMeasureActuals',
      component: MeasureActualsView
    },
    {
      path: '/pms/measure-actuals/create',
      name: 'pmsMeasureActualCreate',
      component: MeasureActualCreate
    },
    {
      path: '/pms/measure-actuals/:id',
      name: 'pmsMeasureActualDetail',
      component: MeasureActualDetail
    },
    {
      path: '/pms/measure-actuals/:id/edit',
      name: 'pmsMeasureActualEdit',
      component: MeasureActualCreate
    },
    {
      path: '/pms/progress-reports',
      name: 'pmsProgressReports',
      component: ProgressReportsView
    },
    {
      path: '/pms/progress-reports/create',
      name: 'pmsProgressReportCreate',
      component: ProgressReportCreate
    },
    {
      path: '/pms/progress-reports/:id',
      name: 'pmsProgressReportDetail',
      component: ProgressReportDetail
    },
    {
      path: '/pms/progress-reports/:id/edit',
      name: 'pmsProgressReportEdit',
      component: ProgressReportCreate
    },
    {
      path: '/pms/reviews',
      name: 'pmsReviews',
      component: PerformanceReviewsView
    },
    {
      path: '/pms/reviews/create',
      name: 'pmsReviewCreate',
      component: PerformanceReviewCreate
    },
    {
      path: '/pms/reviews/:id',
      name: 'pmsReviewDetail',
      component: PerformanceReviewDetail
    },
    {
      path: '/pms/reviews/:id/edit',
      name: 'pmsReviewEdit',
      component: PerformanceReviewCreate
    },
    {
      path: '/pms/monthly-results',
      name: 'pmsMonthlyResults',
      component: MonthlyResultsView
    },
    {
      path: '/pms/monthly-results/create',
      name: 'pmsMonthlyResultCreate',
      component: MonthlyResultCreate
    },
    {
      path: '/pms/monthly-results/:id/edit',
      name: 'pmsMonthlyResultEdit',
      component: MonthlyResultCreate
    },
    {
      path: '/pms/feedback',
      name: 'pmsFeedback',
      component: PerformanceFeedbackView
    },
    {
      path: '/pms/feedback/create',
      name: 'pmsFeedbackCreate',
      component: PerformanceFeedbackCreate
    },
    {
      path: '/pms/teams',
      name: 'pmsTeams',
      component: PerformanceTeamsView
    },
    {
      path: '/pms/teams/create',
      name: 'pmsTeamCreate',
      component: PerformanceTeamCreate
    },
    {
      path: '/pms/teams/:id',
      name: 'pmsTeamDetail',
      component: PerformanceTeamDetail
    },
    {
      path: '/pms/teams/:id/edit',
      name: 'pmsTeamEdit',
      component: PerformanceTeamCreate
    },
    {
      path: '/pms/stakeholder-groups',
      name: 'pmsStakeholderGroups',
      component: StakeholderGroupsView
    },
    {
      path: '/pms/stakeholder-groups/create',
      name: 'pmsStakeholderGroupCreate',
      component: StakeholderGroupCreate
    },
    {
      path: '/pms/stakeholder-groups/:id',
      name: 'pmsStakeholderGroupDetail',
      component: StakeholderGroupDetail
    },
    {
      path: '/pms/stakeholder-groups/:id/edit',
      name: 'pmsStakeholderGroupEdit',
      component: StakeholderGroupCreate
    },
    {
      path: '/pms/rating-scales',
      name: 'pmsRatingScales',
      component: RatingScalesView
    },
    {
      path: '/pms/rating-scales/create',
      name: 'pmsRatingScaleCreate',
      component: RatingScaleCreate
    },
    {
      path: '/pms/rating-scales/:id',
      name: 'pmsRatingScaleDetail',
      component: RatingScaleDetail
    },
    {
      path: '/pms/rating-scales/:id/edit',
      name: 'pmsRatingScaleEdit',
      component: RatingScaleCreate
    },
    {
      path: '/pms/rating-level-sets',
      name: 'pmsRatingLevelSets',
      component: RatingLevelSetsView
    },
    {
      path: '/pms/rating-level-sets/create',
      name: 'pmsRatingLevelSetCreate',
      component: RatingLevelSetCreate
    },
    {
      path: '/pms/rating-level-sets/:id',
      name: 'pmsRatingLevelSetDetail',
      component: RatingLevelSetDetail
    },
    {
      path: '/pms/rating-level-sets/:id/edit',
      name: 'pmsRatingLevelSetEdit',
      component: RatingLevelSetCreate
    },
    {
      path: '/pms/criteria-sets',
      name: 'pmsCriteriaSets',
      component: EvaluationCriteriaSetsView
    },
    {
      path: '/pms/criteria-sets/create',
      name: 'pmsCriteriaSetCreate',
      component: EvaluationCriteriaSetCreate
    },
    {
      path: '/pms/criteria-sets/:id',
      name: 'pmsCriteriaSetDetail',
      component: EvaluationCriteriaSetDetail
    },
    {
      path: '/pms/criteria-sets/:id/edit',
      name: 'pmsCriteriaSetEdit',
      component: EvaluationCriteriaSetCreate
    },
    {
      path: '/pms/evaluation-schemes',
      name: 'pmsEvaluationSchemes',
      component: EvaluationSchemesView
    },
    {
      path: '/pms/evaluation-schemes/create',
      name: 'pmsEvaluationSchemeCreate',
      component: EvaluationSchemeCreate
    },
    {
      path: '/pms/evaluation-schemes/:id',
      name: 'pmsEvaluationSchemeDetail',
      component: EvaluationSchemeDetail
    },
    {
      path: '/pms/evaluation-schemes/:id/edit',
      name: 'pmsEvaluationSchemeEdit',
      component: EvaluationSchemeCreate
    },
    {
      path: '/pms/surveys',
      name: 'pmsSurveys',
      component: PerformanceSurveysView
    },
    {
      path: '/pms/surveys/create',
      name: 'pmsSurveyCreate',
      component: PerformanceSurveyCreate
    },
    {
      path: '/pms/surveys/:id',
      name: 'pmsSurveyDetail',
      component: PerformanceSurveyDetail
    },
    {
      path: '/pms/surveys/:id/edit',
      name: 'pmsSurveyEdit',
      component: PerformanceSurveyCreate
    },
    {
      path: '/pms/evaluation-exceptions',
      name: 'pmsEvaluationExceptions',
      component: EvaluationExceptionsView
    },
    {
      path: '/pms/evaluation-exceptions/special-cases/create',
      name: 'pmsSpecialCaseCreate',
      component: SpecialCaseCreate
    },
    {
      path: '/pms/evaluation-exceptions/special-cases/:id/edit',
      name: 'pmsSpecialCaseEdit',
      component: SpecialCaseCreate
    },
    {
      path: '/pms/evaluation-exceptions/special-cases/:id',
      name: 'pmsSpecialCaseDetail',
      component: SpecialCaseDetail
    },
    {
      path: '/pms/evaluation-exceptions/extension-requests/:id',
      name: 'pmsExtensionRequestDetail',
      component: ExtensionRequestDetail
    },
    {
      path: '/pms/scorecard-evaluations',
      name: 'pmsScorecardEvaluations',
      component: ScorecardEvaluationsView
    },
    {
      path: '/pms/scorecard-evaluations/create',
      name: 'pmsScorecardEvaluationCreate',
      component: ScorecardEvaluationCreate
    },
    {
      path: '/pms/scorecard-evaluations/:id',
      name: 'pmsScorecardEvaluationDetail',
      component: ScorecardEvaluationDetail
    },
    {
      path: '/pms/scorecard-evaluations/:id/edit',
      name: 'pmsScorecardEvaluationEdit',
      component: ScorecardEvaluationCreate
    },
    {
      path: '/pms/calibrations',
      name: 'pmsCalibrations',
      component: AppraisalCalibrationsView
    },
    {
      path: '/pms/calibrations/:id',
      name: 'pmsCalibrationDetail',
      component: AppraisalCalibrationDetail
    },
    {
      path: '/pms/appraisals',
      name: 'pmsAppraisals',
      component: AppraisalsView
    },
    {
      path: '/pms/appraisals/create',
      name: 'pmsAppraisalCreate',
      component: AppraisalCreate
    },
    {
      path: '/pms/appraisals/:id',
      name: 'pmsAppraisalDetail',
      component: AppraisalDetail
    },
    {
      path: '/pms/appraisals/:id/edit',
      name: 'pmsAppraisalEdit',
      component: AppraisalCreate
    },
    {
      path: '/pms/annual-summaries',
      name: 'pmsAnnualSummaries',
      component: AnnualAppraisalSummariesView
    },
    {
      path: '/pms/annual-summaries/:id',
      name: 'pmsAnnualSummaryDetail',
      component: AnnualSummaryDetail
    },
    {
      path: '/pms/outcome-rules',
      name: 'pmsOutcomeRules',
      component: OutcomeRulesView
    },
    {
      path: '/pms/outcome-rules/create',
      name: 'pmsOutcomeRulesCreate',
      component: OutcomeRulesCreate
    },
    {
      path: '/pms/outcome-rules/:id',
      name: 'pmsOutcomeRulesDetail',
      component: OutcomeRulesCreate
    },
    {
      path: '/pms/outcome-rules/:id/edit',
      name: 'pmsOutcomeRulesEdit',
      component: OutcomeRulesCreate
    },
    {
      path: '/pms/monitoring-setup',
      name: 'pmsMonitoringSetup',
      component: MonitoringSetupView
    },
    {
      path: '/pms/monitoring-setup/form-templates/create',
      name: 'pmsFormTemplateCreate',
      component: FormTemplateCreate
    },
    {
      path: '/pms/monitoring-setup/form-templates/:id/edit',
      name: 'pmsFormTemplateEdit',
      component: FormTemplateCreate
    },
    {
      path: '/pms/monitoring-setup/form-templates/:id',
      name: 'pmsFormTemplateDetail',
      component: FormTemplateDetail
    },
    ...pmsD1Routes,
    {
      path: '/help',
      name: 'helpCenter',
      component: HelpCenterView
    },
    {
      path: '/pms/:pathMatch(.*)*',
      redirect: '/pms/periods'
    }
  ]
});

setUnsavedGuardRouter(router);

router.beforeEach(async (to, from) => {
  const pageContent = document.querySelector('.page-content') as HTMLElement | null;
  if (pageContent && from.fullPath) {
    saveScrollPosition(from.fullPath, pageContent.scrollTop);
  }

  if (
    from.path !== to.path &&
    isFormRoutePath(from.path) &&
    getIsActiveFormDirty() &&
    !shouldBypassUnsavedGuard(from.path)
  ) {
    const allow = await promptUnsavedChanges(from.fullPath, to.fullPath);
    if (!allow) {
      return false;
    }
  }

  return true;
});

router.beforeResolve((to, from) => {
  if (to.path !== from.path) {
    resetActiveFormTracking(to.path);
  }
});

router.afterEach((to) => {
  closeStatusTransitionModal();
  recordRouteForModule(to.fullPath);
});

export default router;
