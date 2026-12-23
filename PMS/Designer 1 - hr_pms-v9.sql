-- =============================================================================
--  Haleta ERP -- Human Resources (HR) Module Schema
--  Section 14 -- Performance Management System (PMS / Balanced Scorecard)
--  DESIGNER 1 EXTRACT (Group 1: Setup, Strategy & Governance) -- Endris Mussa
--  Scope: framework shell and structure (directives, frameworks, perspectives,
--  scorecard and objective levels, initiative criteria, readiness items, record
--  retention), mandates and strategic planning (SWOT/PESTLE, statements, segments,
--  objectives, strategy map, consolidation, cascade assignments), measure dictionary
--  and long-range targets, initiatives and results-based budget, integrity checks,
--  directive compliance cases, integrations, and legacy spreadsheet migration.
--
--  ARRANGED BY PMS SIDEBAR NAVIGATION (42 tables across 4 sidebar groups / 14 pages)
--    14.0  Lookup values registry (full reference, 149 lookup types)
--    1     FRAMEWORK & SETUP (9 tables)
--            1.1  Performance Frameworks (/pms/frameworks) .............. 4 tables [14.1]
--            1.2  Framework Setup (/pms/framework-setup) .............. 3 tables [14.1]
--            1.3  Performance Mandates (/pms/mandates) ................ 1 table  [14.2]
--            1.4  Readiness Checklist (/pms/readiness) ................ 1 table  [14.1]
--    2     STRATEGY FOUNDATION (15 tables)
--            2.1  Strategic Plans (/pms/strategic-plans) .............. 9 tables [14.2]
--            2.2  Objectives & Strategy Map (/pms/strategy-map) ....... 5 tables [14.2]
--            2.3  Cascade Assignments (/pms/cascade-assignments) ...... 1 table  [14.2]
--    3     MEASURES & INITIATIVES (11 tables)
--            3.1  Measure Dictionary (/pms/measures) .................. 2 tables [14.3]
--            3.2  Objective Measures & Targets (/pms/objective-measures) 2 tables [14.3]
--            3.3  Strategic Initiatives (/pms/initiatives) ............ 7 tables [14.4]
--    4     GOVERNANCE & MIGRATION (7 tables)
--            4.1  Integrity Checks (/pms/integrity-checks) ............ 1 table  [14.8]
--            4.2  Compliance Cases (/pms/compliance-cases) ............ 1 table  [14.10]
--            4.3  Integrations (/pms/integrations) .................... 2 tables [14.10]
--            4.4  Legacy Import (/pms/legacy-import) .................. 3 tables [14.10]
--
--  RULES
--    1. One engine, many frameworks. A PerformanceFramework row (platform seed or
--       tenant clone) decides perspectives, levels, weights, scales, bands, status
--       colours, evaluation splits, deadlines and consequences. Seeds:
--       ET_DIRECTIVE_404 | CORPORATE_BSC | DIMENSIONAL_BSC | RBM_LOGFRAME | SIMPLE_KPI.
--       No mandated number (a weight split, a band, a deadline) is a column default
--       or a code constant: each is a data row of its seed.
--    2. Feature flags on the framework (uses_perspectives, uses_weights,
--       uses_team_review, uses_stakeholder_evaluation, distribution_policy,
--       uses_incentive, uses_measure_dimensions, tracking_depth) switch whole feature
--       groups off, so a small company on SIMPLE_KPI sees a small product.
--    3. One scorecard shape for every level: organisation, unit, board, team,
--       programme and employee scorecards are the same tables; ScorecardLevel is a
--       configurable catalogue.
--    4. A Measure is defined once (effective-dated) and placed on many scorecards,
--       each placement with its own weight, targets and actuals.
--    5. Stored results are snapshots: achievement %, weighted scores and rating levels
--       are frozen when an evaluation is finalised, so a later change of weights or
--       bands never rewrites history. Everything else is derived.
--    6. The rulebook is versioned: a framework row is one version (entity + code +
--       version). Each PerformancePeriod pins the version in force; the version, its
--       lines and its schemes lock when the first period on it leaves draft. A change
--       for next year is a new version.
--    7. Weights are numeric(5,2). PerformanceFramework.weight_mode decides how
--       siblings reconcile: share_of_parent = siblings sum to 100.00; share_of_total =
--       a parent is the sum of its children. The service checks this on submit, never
--       a database constraint, because drafts are legitimately incomplete.
--
--  CROSS-MODULE CONTRACTS
--    * Money never leaves through PMS. IncentiveAward -> HR EmployeeBonus / PayrollInput
--      (source_type 'IncentiveAward'); a merit increase -> HR CompensationProposal.
--    * Demotion and dismissal are HR documents (EmployeeMovement, EmployeeSeparation)
--      raised from a PerformanceConsequence; PMS never edits an assignment or a contract.
--    * An appeal the supervisor does not settle becomes an HR GrievanceCase (category
--      performance_evaluation, which PMS adds to GRIEVANCE_CATEGORY); committee sittings
--      are its GrievanceUpdate rows. PMS keeps the link and the outcome only.
--    * Initiative budgets are requests; Accounting reads InitiativeBudgetLine as its source.
--    * Computed figures come from the Report module. A Measure may point at a Kpi;
--      readings are copied from KpiValue into ScorecardMeasureActual through
--      common/Contracts/. PMS never queries another module's tables and never builds a
--      second metric engine.
--    * Open core request: COMMITTEE_ROLE needs a vice_chair value, so a deputy who signs
--      for an absent chair can be recorded.
--
--  CONVENTIONS
--    id, uuid                 BIGSERIAL PK; varchar(50), UNIQUE (tenant_id, uuid)
--    code                     catalogue rows: business code, backend-generated; documents
--                             (scorecards, reports, appeals ...): the number from the
--                             document type's DocumentSequence
--    name, description,       jsonb { en, am }
--      notes, reasons
--    <thing>_id               FK to a PMS or HR table (same schema)
--    XFK <Thing>              FK to a core table, or XFK Report <Thing> to the Report
--                             module -- still a real constraint:
--                             ->constrained(schemaTable(X::class)). whereHas across
--                             connections fails on search_path: resolve ids, then whereIn
--    <x>_lookup_value_id      FK LookupValue, typed by the LookupType named in 14.0. A workflow
--                             state is named after its type: SCORECARD_STATE ->
--                             scorecard_state_lookup_value_id
--    status_lookup_value_id   reserved for core LOOKUP_VALUE_STATUS (PENDING | ACCEPT_FOR_ALL |
--                             ACCEPT_FOR_THIS | REJECT): the sharing decision on a [REF] row
--    document_id              implied on every PMS document that has a core DocumentType:
--                             nullable FK to the core Document (approval, signatures, files)
--    tenant_id, entity_id     FK Entity (tenant root), FK Entity (owning node)
--    user_id                  XFK User, the user who created the row
--    state                    smallint, 1 active / 0 inactive, default 1
--    timestamps, soft delete  created_at, updated_at, deleted_at on every table
--    weight_percent           numeric(5,2); see rule 7
--    approvals                per-document approval tables (ScorecardApproval ...) follow the
--                             HR pattern (LeaveRequestApproval ...), each with its own verdicts
--    permissions              keys live in modules/HR/Helper/Permission/PermissionList.php;
--                             there are no PMS ACL tables
--    [FOLLOW-UP MIGRATION]    an FK to a table that migrates later (further down this file,
--                             or a later HR section)
--    CHECK (database) is a real constraint; CHECK (app-level) is enforced by the service.
--
--  TENANCY TAGS
--    [DIST]   tenant-owned; NOT NULL indexed tenant_id, stamped by ModelTrait
--    [REF]    shared catalogue: entity_id NULL = platform seed under core governance
--             (status_lookup_value_id); an implied pivot Entity<Name> (tenant_id,
--             entity_id, <name>_id, user_id) records which entities adopted an
--             ACCEPT_FOR_THIS row
--    [LINE]   tenant_id and entity_id are listed and copied from the header (Tenancy::LINES).
--             A line of a [REF] header has no tenant, entity or status of its own and no
--             pivot: it is governed through its header (allowsNullEntity true)
--    UNIQUE lists the business key; the migration prepends tenant_id on [DIST] and [LINE].
--    42 tables: 10 [DIST] + 27 [LINE] + 5 [REF] (extracted from hr_pms-v9.sql: 116 tables total; 149 lookup types kept in 14.0 for reference).
--
--  REUSED -- referenced, never redefined
--    core     Entity / EntityType, Party (outside stakeholders, donors, board), Employee,
--             User, Role, LookupType / LookupValue / LookupTransition, Workflow /
--             WorkflowStep, DocumentType / DocumentSequence / Document / DocumentAttachment,
--             Committee / CommitteeMember (bound to PMS roles by PerformanceMandate),
--             WorkCalendar (+ Weekday, Day), Currency, CustomField*, RBAC and identity (PMS
--             stores no credential), notification engine (PMS adds the PMS_EVENT keys only)
--    hr       OrganizationUnit, JobPosition, JobGrade, LeaveRequest, EmployeeMovement,
--             EmployeeSeparation, DisciplinaryCase, GrievanceCase, BonusScheme, EmployeeBonus,
--             PayrollInput, CompensationProposal, Recognition, TrainingNeed
--    report   Report, Dashboard, DashboardWidget, Kpi, KpiValue: scorecard and strategy-map
--             reports and every computed figure (Measure -> Kpi, readings <- KpiValue)
--    audit    who changed a measure, a target or a score
--
--  EXAMPLE TENANTS
--    Haleta Group (tenant 1, CORPORATE_BSC): entities 3 HQ, 7 Retail, 9 East, 12 Piazza
--      shop; employees 7, 14, 22, 31, 44; units 1 HR, 2 Finance, 6 Payroll, 8 East Region,
--      71 CTO, 72 COO, 73 CISO; positions 81 PM/SM, 82 BA/PO; committee 6 Group executive
--    Federal Trade Bureau (entity 20, public body, ET_DIRECTIVE_404): employees 201 bureau
--      head, 202 Licensing process leader, 203-206 experts, 207 Inspection process leader,
--      208-213 other staff; units 51 Licensing, 52 Inspection, 53 Plan & Change;
--      committees 21 management, 22 goal cascading, 23 plan drafting, 24 Licensing evaluation
--    Lisan Relief (entity 30, NGO, RBM_LOGFRAME): employees 301 country director,
--      302 programme manager, 303 M&E officer; unit 61 Programmes
--    Employee 403 works for a DIMENSIONAL_BSC tenant.
--    Fiscal year = Ethiopian budget year, Hamle 1 - Sene 30 ("2018EC" = 2026-07-08 ..
--    2027-07-07).
-- =============================================================================


#14.0 Lookup values registry (seeded via LookupType / LookupValue)

	-- (open) = tenants may add values (LookupValue.created_by_entity_id + EntityLookupValue).
	-- A workflow state type also needs lookup_transitions: the legal moves between its values.

	##14.0.1 Framework configuration
		- FRAMEWORK_TYPE                : balanced_scorecard | results_based | kpi | okr | hybrid
		- PERFORMANCE_PERIOD_TYPE       : strategic | annual | half_year | quarter | month
		- TRACKING_DEPTH                : quarter | month | half_month | week | day
		- SHORT_SERVICE_RULE            : carry_forward_previous | prorate | skip
		- ANNUAL_RESULT_METHOD          : average_of_periods | last_period | weighted_periods
		- WEIGHT_MODE                   : share_of_parent | share_of_total
		- PLANNING_MODE                 : assigned_top_down | self_drafted | negotiated
		- PERSPECTIVE_ROLE              : goal | constraint | enabler
		- SCORECARD_SUBJECT             : entity | organization_unit | committee | team | initiative | employee
		                                | strategic_theme
		- RATING_SCALE_USE              : criterion | qualitative_measure | survey | initiative_impact
		                                | achievement_level | stakeholder_attribute
		- EVALUATION_CRITERIA_USE       : employee_behaviour | leadership | stakeholder | organisation_assessment
		                                | customer_satisfaction | employee_survey | system_effectiveness | readiness
		- EVALUATION_SUBJECT            : organisation | organization_unit | unit_leader | employee | initiative | team
		                                | committee | strategic_theme
		- EVALUATION_COMPONENT_TYPE     : plan_achievement | criteria_rating | unit_result | stakeholder_rating
		                                | survey_result
		- ACTIVITY_GROUP (open)         : objective | initiative | learning_growth
		- EVALUATION_SLICE_MATCH        : first_match | explicit_only
		- EVALUATOR_SOURCE              : system | supervisor | committee | team | self | peer | subordinate
		                                | stakeholder | external
		- PLAN_CONTENT_SOURCE (open)    : scorecard_measures | scorecard_activities | initiative_progress
		                                | development_plan | monthly_results_average | weekly_reviews_average
		- REVIEW_LEVEL                  : team | organization_unit | sector | senior_head | management_committee
		                                | all_staff | stakeholder | board
		- REVIEW_CADENCE                : daily | weekly | biweekly | monthly | quarterly | half_yearly | yearly
		                                | ad_hoc
		- CONSEQUENCE_TYPE              : recognition | bonus | step_increment | merit_increase | promotion_eligibility
		                                | capacity_building | improvement_plan | warning | demotion | dismissal | none
		- MEASURE_SCORING_METHOD        : linear | capped_linear | tiered | binary | milestone | qualitative
		                                | banded_level | exact_target | range_tolerance
		- PERFORMANCE_TEAM_TYPE (open)  : change_army_1to5 | squad | shift_crew | quality_circle | project_team | other
		- DISTRIBUTION_POLICY           : none | advisory | justify | enforce
		- DISTRIBUTION_SCOPE            : entity | organization_unit
		- COMPONENT_MISSING_RULE        : block | redistribute | score_zero
		- TOP_PERFORMER_SCOPE           : team | organization_unit | entity
		- RANKING_BASIS                 : total | plan_achievement | criteria_rating
		- APPEAL_STAGE                  : supervisor | next_level_head | grievance_committee | external_tribunal
		- APPEAL_FILING_CLOCK           : subject_signature | result_announcement
		- POLICY_SOURCE_TYPE (open)     : directive | development_plan | sector_strategy | proclamation | regulation
		                                | international_commitment | group_strategy | other
		- FRAMEWORK_PUBLICATION_STATE   : draft | pending_approval | published | superseded
		- READINESS_CHECK (open)        : fiscal_calendar | performance_cycle | perspectives | perspective_weights
		                                | rating_bands | scorecard_levels
		- DELEGABLE_ACTION (open)       : plan_approval | agreement_signature | review_chair | evaluation
		                                | result_approval | report_acceptance | calibration | grievance_decision
		                                | cascade_approval
		- PLAN_ADEQUACY                 : not_checked | adequate | sub_standard | over_capacity
		- INTEGRITY_CHECK_TYPE (open)   : score_inflation | cross_level_inconsistency | distribution_breach
		                                | missing_evidence | late_evaluation | unsigned_agreement | weight_total_breach
		                                | data_quality
		- PMS_EVENT (open)              : plan_submitted | plan_returned | plan_approved | plan_locked
		                                | realignment_required | agreement_due
		- FORM_PURPOSE (open)           : plan | action_plan | report | review | evaluation | behaviour | leadership
		                                | agreement | development | assessment | summary | letter
		- RETENTION_ANCHOR              : period_end | approval_date | signature_date | separation_date
		- RETENTION_DISPOSAL            : archive | anonymise | destroy | keep_forever
		- INTEGRITY_CHECK_STATE         : open | under_review | upheld | dismissed | corrected
		- COMPETENCY_CATALOG (open)     : customer_focus | integrity | teamwork | communication | accountability
		                                | innovation | leadership | problem_solving | adaptability | technical_mastery
		                                | service_excellence | safety_awareness | other

	##14.0.2 Strategy foundation
		- STRATEGIC_PLAN_STATE          : draft | consultation | submitted | approved | active | revised | closed
		- PLAN_STATEMENT_TYPE           : mission | vision | core_value | strategic_result | destination | strategy
		                                | monitoring_evaluation | bhag | tagline | mandate | policy_basis
		                                | planning_assumption
		- OBJECTIVE_KIND                : outcome | activity
		- RESULT_LEVEL                  : input | impact | outcome | output | activity
		- OBJECTIVE_CATEGORY (open)     : revenue_growth | productivity | operational_excellence | product_leadership
		                                | customer_intimacy | operations_management | customer_management | innovation
		                                | regulatory_social | human_capital | information_capital
		                                | organizational_capital | service_delivery | good_governance | other
		- OBJECTIVE_LINK_STRENGTH       : weak | moderate | strong
		- OBJECTIVE_ASSIGNMENT_ROLE     : lead | contributor | informed
		- PERFORMANCE_MANDATE           : plan_preparation | plan_approval | goal_cascading | evaluation
		                                | follow_up_review | result_approval | calibration | grievance
		                                | directive_oversight | integrity_control
		- CASCADE_ASSIGNMENT_STATE      : proposed | approved | rejected
		- ASSESSMENT_METHOD (open)      : swot | pestle | mandate_analysis | stakeholder_analysis | industry_analysis
		                                | policy_review | other
		- ASSESSMENT_ITEM_TYPE (open)   : strength | weakness | opportunity | threat | pain | enabler | strategic_issue
		                                | mandate_requirement | policy_alignment
		- PESTLE_FACTOR                 : political | economic | social | technological | legal | environmental
		                                | demographic
		- ASSESSMENT_IMPACT             : high | medium | low
		- STAKEHOLDER_SEGMENT_TYPE (open) : customer | beneficiary | regulator | partner | donor | supplier | employee
		                                  | community | owner | other
		- COMPANY_VALUE (open)          : (no seed values: each organisation names its own)
		- VALUE_PROPOSITION_TYPE        : expectation | promise | requirement | dissatisfier
		- ASSESSMENT_CATEGORY (open)    : human_resource | material_resource | financial_resource | internal_revenue
		                                | information_systems | student_service | general_service | physical_facilities
		                                | policies_guidelines | management_practice | intangibles
		- STAKEHOLDER_ATTRIBUTE (open)  : revenue_impact | influence | interest | direct_benefit | mandate_importance
		                                | urgency | contact_frequency
		- VALUE_ATTRIBUTE (open)        : function | quality | timeliness | price_cost | relationship | image | other
		- OBJECTIVE_CASCADE_TYPE        : common | shared | hybrid
		- ROLLUP_METHOD                 : average | weighted_average | sum | highest | lowest | none
		- OBJECTIVE_SCOPE               : theme | corporate
		- LINK_VALIDATION               : untested | supported | inconclusive | refuted
		- THEME_CATEGORY (open)         : core_mandate | service_delivery | growth | efficiency | capacity_building
		                                | governance | partnership | other
		- CASCADE_SIGNIFICANCE          : predominant | significant | minor
		- VALUE_DISCIPLINE              : operational_excellence | product_leadership | customer_intimacy

	##14.0.3 Measure dictionary and long-range targets
		- MEASURE_INDICATOR_TYPE        : lag | lead
		- MEASURE_FREQUENCY             : daily | weekly | monthly | quarterly | half_yearly | yearly
		- MEASURE_UNIT (open)           : number | percent | currency | days | hours | ratio | index | rating | yes_no
		                                | milestone | other
		- MEASURE_POLARITY              : higher_is_better | lower_is_better | within_range
		- TARGET_OPERATOR               : at_least | at_most | more_than | less_than | exactly | between
		- MEASURE_AGGREGATION           : sum | average | last | min | max | weighted_average
		- MEASURE_DATA_QUALITY          : high | medium | low
		- DATA_COLLECTION_METHOD (open) : records | system | survey | focus_group | observation | interview | inspection
		                                | other
		- TARGET_TYPE                   : bhag | stretch | horizon | incremental
		- MEASURE_DIMENSION (open)      : quantity | quality | time | cost | efficiency | other
		- TARGET_SOURCE                 : baseline_trend | executive_decision | employee_input | stakeholder_feedback
		                                | industry_average | benchmark | government_mandate | donor_agreement
		                                | historical_trend | expert_judgment | research_finding | similar_programme
		- TARGET_BASIS                  : absolute | baseline | previous_period_actual | previous_period_target
		- MEASURE_ROLE (open)           : owner | collector | validator | verifier | approver | reviewer | other
		- ACTUAL_ASSURANCE_STATE        : not_required | pending | in_progress | accepted | returned | rejected
		- ACCOUNTABILITY_HOLDER_RULE    : subject_unit_head | parent_unit_head | ancestor_level_head | entity_head
		- MEASURE_SIGNOFF_DECISION (open) : validated | verified | approved | rejected | returned | noted
		- SIGNOFF_OUTCOME               : accepted | rejected | returned

	##14.0.4 Initiatives and results-based budget
		- INITIATIVE_TYPE               : programme | project | major_activity | reform
		- INITIATIVE_STATE              : proposed | prioritised | approved | in_progress | on_hold | completed
		                                | cancelled | eliminated
		- INITIATIVE_ORIGIN             : existing_inventory | workshop_parking_lot | strategy_map | gap_analysis
		                                | mandated
		- INITIATIVE_CUT_IMPACT         : can_eliminate | can_reduce | crucial
		- BUDGET_NATURE                 : operating | capital
		- MILESTONE_STATE               : pending | in_progress | done | missed | dropped
		- INITIATIVE_REQUIREMENT_TYPE (open) : budget | personnel | facility_space | equipment | vendor
		                                     | management_support | legal_approval | data | training | other
		- INITIATIVE_RESPONSIBILITY_ROLE (open) : executive_owner | leader | implementing | supporting | funder
		                                        | approver | lead | contributor | informed | other

	##14.0.5 Periods, scorecards, cascading and agreement
		- PERFORMANCE_PERIOD_STATE      : draft | planning | agreement | in_progress | evaluation | calibration | closed
		- PERFORMANCE_TEAM_ROLE         : leader | member | secretary
		- SCORECARD_STATE               : draft | submitted | reviewed | returned | approved | agreed | locked
		                                | in_progress | evaluated | closed | cancelled
		- SCORECARD_ALIGNMENT           : identical | contributory | influencing
		- MEASURE_ROLLUP_RELATION       : cascaded | contributing | supporting
		- SCORECARD_OBJECTIVE_ORIGIN    : planned | unplanned_assignment | committee_work | carried_over
		                                | extra_achievement
		- TARGET_BUCKET                 : year | half_year | quarter | month | week | day | half_month
		- SCORECARD_APPROVAL_STATE      : pending | approved | rejected
		- PERFORMANCE_AGREEMENT_STATE   : draft | awaiting_subject | declined | awaiting_supervisor | signed | amended
		                                | void

	##14.0.6 Action plans and actuals
		- ACTIVITY_STATE                : planned | in_progress | done | delayed | dropped | carried_over
		- PROGRESS_REPORT_STATE         : draft | submitted | in_review | accepted | rejected
		- PROGRESS_APPROVAL_STATE       : pending | accepted | rejected
		- ACTUAL_DATA_STATE             : missing | provisional | final | corrected
		- ACTIVITY_ROLE (open)          : responsible | accountable | consulted | informed | support

	##14.0.7 Monitoring and review
		- STAKEHOLDER_GROUP_TYPE (open) : citizen_wing | customer_forum | board | donor_group | supplier_forum
		                                | community | regulator | other
		- REVIEW_STYLE                  : by_perspective | by_cause_effect_chain | by_exception
		- REVIEW_STATE                  : scheduled | held | cancelled
		- REVIEW_ATTENDANCE             : present | absent | excused
		- GAP_DOMAIN (open)             : attitude | skill | knowledge | process | organization | resource
		- REVIEW_ACTION_STATE           : open | in_progress | done | overdue | dropped
		- FEEDBACK_TYPE                 : praise | coaching | corrective | request
		- FEEDBACK_AUDIENCE             : employee | direct_reports | performance_team | organization_unit

	##14.0.8 Evaluation
		- SURVEY_STATE                  : draft | open | closed | analysed
		- SURVEY_RESPONDENT_TYPE        : stakeholder | customer | employee | committee | anonymous
		- SCORECARD_EVALUATION_STATE    : draft | computed | under_review | verified | approved | reopened
		- APPRAISAL_STATE               : not_started | self_review | team_review | supervisor_review | calibration
		                                | awaiting_acknowledgment | acknowledged | disputed | completed
		- APPRAISAL_SUBJECT             : employee | unit_leader
		- EVALUATION_BASIS              : normal | partial_service | carried_forward | probation | transferred_in
		                                | not_evaluated
		- SPECIAL_CASE_TYPE (open)      : maternity_leave | paternity_leave | certified_illness | justified_absence
		                                | unjustified_absence | study_leave | secondment | probation | transfer_in
		                                | transfer_out | new_appointment | suspension | committee_assignment
		                                | acting_appointment
		- SPECIAL_CASE_TREATMENT        : evaluate_normally | prorate | carry_forward_previous | use_probation_result
		                                | import_previous_office | not_evaluated
		- SPECIAL_CASE_STATE            : registered | evidence_pending | applied | rejected | cancelled
		- COMPLIANCE_CASE_TYPE (open)   : non_implementation | late_planning | late_evaluation | unsigned_agreement
		                                | missing_review | score_manipulation | refusal_to_evaluate | directive_breach
		- COMPLIANCE_CASE_STATE         : reported | under_review | substantiated | dismissed | referred_to_discipline
		                                | closed
		- APPRAISAL_AGREEMENT           : agreed | disagreed
		- APPRAISAL_COMPONENT_STATE     : pending | submitted | waived
		- FINDING_KIND                  : strength | gap
		- CALIBRATION_STATE             : draft | in_session | justified | approved
		- EXTENSION_REQUEST_STATE       : submitted | approved | approved_with_penalty | rejected | expired

	##14.0.9 Outcomes
		- CONSEQUENCE_STATE             : proposed | pending_approval | approved | rejected | executed | cancelled
		- INCENTIVE_PLAN_STATE          : draft | approved | active | closed
		- INCENTIVE_PAYOUT_MODEL        : all_or_nothing | tiered | linear
		- INCENTIVE_FUNDING             : budgeted | self_funded
		- INCENTIVE_REWARD_KIND         : cash | points | mixed
		- INCENTIVE_AWARD_STATE         : computed | approved | settled | forfeited | cancelled
		- IMPROVEMENT_PLAN_TYPE         : self_development | remedial
		- IMPROVEMENT_PLAN_STATE        : draft | active | extended | passed | failed | cancelled
		- IMPROVEMENT_PLAN_ACTION_STATE : pending | in_progress | done | missed
		- IMPROVEMENT_RESPONSIBLE (open) : self | team | supervisor | institution
		- TOP_PERFORMER_SELECTION_STATE : draft | nominated | approved | rejected
		- GRIEVANCE_CATEGORY            : (HR lookup) + performance_evaluation, added by this module
		- APPEAL_STATE                  : submitted | under_review | upheld | partially_upheld | rejected | escalated
		                                | withdrawn

	##14.0.10 Compliance, interoperability and migration
		- INTEGRATION_TARGET (open)     : hrms | payroll | promotion | demotion | notification | sso | document_archive
		                                | ministry_portal | other
		- INTEGRATION_DIRECTION         : outbound | inbound
		- INTEGRATION_MESSAGE_STATE     : queued | sending | sent | acknowledged | failed | retrying | cancelled
		                                | manual_export
		- IMPORT_BATCH_STATE            : draft | mapped | validated | previewed | pending_approval | committed
		                                | rejected | failed | rolled_back
		- IMPORT_ROW_STATE              : pending | valid | invalid | corrected | imported | skipped
		- LEGACY_RECORD_TYPE (open)     : plan | scorecard | agreement | action_plan | achievement | half_year_result
		                                | annual_result | behaviour_result | employee_master | org_structure | team

#1 FRAMEWORK & SETUP

	-- Framework shell, structure, directives, initiative scoring criteria, standing mandates,
	-- go-live readiness checks, and record retention rules. Every tenant clones a seed
	-- framework (ET_DIRECTIVE_404, CORPORATE_BSC, DIMENSIONAL_BSC, RBM_LOGFRAME, SIMPLE_KPI)
	-- and shapes perspectives, scorecard levels, and objective levels before strategy starts.

	##1.1 Performance Frameworks -- /pms/frameworks (hr_pms-v9.sql 14.1 · 4 tables)

	-- Core rulebook version and structural tiers (tasks S1 & S2). Note: Designer 2 and
	-- Designer 3 own the remaining 16 tables in section 14.1 (4 monitoring rules -> D2,
	-- 12 scoring & outcome rules -> D3); all 14.1 screens share the Lead config-page template.

	### PerformanceFramework [REF] -- one performance-management rulebook version; every other table hangs from it
		- id
		- uuid
		- code                             -- rulebook lineage: ET_DIRECTIVE_404, CORPORATE_BSC, SIMPLE_KPI ...
		- name                             -- jsonb
		- description                      -- jsonb nullable -- legal basis or method note
		- framework_type_lookup_value_id   -- FK LookupValue (FRAMEWORK_TYPE)
		- performance_directive_id         -- FK PerformanceDirective nullable -- the instrument this version implements
		- entity_id                        -- FK Entity nullable -- NULL = platform seed; set = a tenant's clone
		- cloned_from_id                   -- FK self nullable -- copied from: the seed or the previous version
		- version                          -- integer -- 1, 2, 3 ... within one lineage (same entity_id and code)
		- effective_from                   -- date -- first period_start this version may govern
		- effective_to                     -- date nullable -- NULL = current; else the day before the next version
		- locked_at                        -- timestamp nullable -- set when the first period on it leaves draft
		- change_reason                    -- jsonb nullable -- why this version was issued
		- publication_state_lookup_value_id -- FK LookupValue (FRAMEWORK_PUBLICATION_STATE)
		- published_at                     -- timestamp nullable -- when it was published
		- published_by_employee_id         -- XFK Employee nullable -- who authorised publication
		- publication_workflow_id          -- XFK Workflow nullable -- the approval that published this version
		- forbid_self_approval             -- bool -- nobody approves what they prepared or what evaluates them
		- uses_capacity_check              -- bool -- executor plans are checked against job and capacity before submit
		- achievement_cap_percent          -- numeric(6,2) nullable -- default achievement ceiling per measure, e.g. 120
		- achievement_floor_percent        -- numeric(6,2) nullable -- lowest achievement a measure may score, e.g. 0
		- score_max                        -- numeric(6,2) -- top of the result scale: 100.00
		- criterion_rating_scale_id        -- FK RatingScale -- default scale for criteria ratings
		- evaluation_period_type_lookup_value_id -- FK LookupValue (PERFORMANCE_PERIOD_TYPE) -- default rhythm
		- strategic_horizon_years          -- integer nullable -- default StrategicPlan length; the plan's own dates win
		- annual_result_method_lookup_value_id -- FK LookupValue (ANNUAL_RESULT_METHOD) -- builds the year result
		- agreement_due_days               -- integer nullable -- the agreement is signed within N days of period start
		- evaluation_due_days              -- integer nullable -- evaluation is finished within N days of period end
		- min_service_months               -- numeric(4,1) nullable -- least months worked to be evaluated on the period
		- short_service_rule_lookup_value_id -- FK LookupValue (SHORT_SERVICE_RULE) nullable -- below min_service
		- service_deducting_leave_codes    -- jsonb nullable -- HR LeaveType codes whose days do not count as work
		- tracking_depth_lookup_value_id   -- FK LookupValue (TRACKING_DEPTH) -- finest action-plan bucket shown
		- uses_perspectives                -- bool -- false = a flat KPI list
		- uses_weights                     -- bool -- false = every sibling counts equally
		- uses_team_review                 -- bool -- peer-team rating and the weekly team review are used
		- team_type_lookup_value_id        -- FK LookupValue (PERFORMANCE_TEAM_TYPE) nullable -- needed with team review
		- team_min_members                 -- integer nullable -- smallest valid team, leader included
		- team_max_members                 -- integer nullable -- largest valid team, leader included
		- uses_stakeholder_evaluation      -- bool -- outside stakeholders get a share of the organisation result
		- distribution_policy_lookup_value_id -- FK LookupValue (DISTRIBUTION_POLICY) -- use of guide_percent
		- distribution_scope_lookup_value_id -- FK LookupValue (DISTRIBUTION_SCOPE) nullable -- NULL if no policy
		- uses_incentive                   -- bool -- the IncentivePlan features are on
		- uses_measure_dimensions          -- bool -- every measurement row names its dimension: cost, time, quality ...
		- uses_measure_standards           -- bool -- forms show an editable standard per level on every measurement row
		- slice_match_lookup_value_id      -- FK LookupValue (EVALUATION_SLICE_MATCH) -- how components claim rows
		- weight_mode_lookup_value_id      -- FK LookupValue (WEIGHT_MODE)
		- weight_total                     -- numeric(7,2) -- what a complete scorecard adds up to: 100.00
		- default_scoring_method_lookup_value_id -- FK LookupValue (MEASURE_SCORING_METHOD) nullable
		- bonus_cap_percent                -- numeric(5,2) nullable -- most bonus measures may add; NULL = none allowed
		- report_accept_note_required      -- bool -- an approver must write a note to accept a progress report, too
		- max_themes                       -- integer nullable -- guide cap on strategic themes
		- max_objectives                   -- integer nullable -- guide cap on objectives per scorecard
		- max_measures                     -- integer nullable -- guide cap on measures per scorecard
		- min_objectives                   -- integer nullable -- fewest objectives a scorecard may be submitted with
		- min_measures                     -- integer nullable -- fewest measurement rows for a submit
		- is_system                        -- bool -- platform-seeded row
		- status_lookup_value_id           -- FK LookupValue (LOOKUP_VALUE_STATUS)
		- user_id
		- state
		-- UNIQUE (entity_id, code, version) NULLS NOT DISTINCT
		-- line-row codes (Perspective.code, ScorecardLevel.code, RatingLevel.code ...) identify a row across
		-- versions: a version may add or retire a code, never reuse it for another meaning
		-- an EvaluationCriteriaSet used by a locked version is read-only; changing its form means a new set
		> examples:
			| id | code             | ver | type               | entity | eval      | distrib  | scoring       |
			| -- | ---------------- | --- | ------------------ | ------ | --------- | -------- | ------------- |
			| 1  | ET_DIRECTIVE_404 | 1   | balanced_scorecard | --     | half_year | justify  | capped_linear |
			| 2  | CORPORATE_BSC    | 1   | balanced_scorecard | --     | annual    | none     | tiered        |
			| 3  | RBM_LOGFRAME     | 1   | results_based      | --     | annual    | none     | linear        |
			| 4  | DIMENSIONAL_BSC  | 1   | balanced_scorecard | --     | half_year | advisory | banded_level  |
			| 5  | FTB_404          | 1   | balanced_scorecard | 20     | half_year | justify  | capped_linear |

	### Perspective [LINE] -- one perspective of a framework; rename, reorder, add or drop freely
		- id
		- uuid
		- performance_framework_id         -- FK PerformanceFramework -- owning framework
		- code                             -- unique per framework: CUSTOMER, FINANCE, LEARNING_GROWTH ...
		- name                             -- jsonb -- { en: "Customer / Citizen", am: "ተገልጋይ" }
		- description                      -- jsonb nullable -- the question the perspective answers
		- role_lookup_value_id             -- FK LookupValue (PERSPECTIVE_ROLE)
		- order                            -- integer -- position on the strategy map, 1 = top
		- min_weight_percent               -- numeric(5,2) nullable -- lowest weight a scorecard may give it
		- max_weight_percent               -- numeric(5,2) nullable -- highest weight a scorecard may give it
		- default_weight_percent           -- numeric(5,2) nullable -- pre-filled when a scorecard is created
		- colour                           -- text nullable -- band colour on the strategy map
		- state
		-- UNIQUE (performance_framework_id, code)
		-- the same weight at every level is enforced by ScorecardLevel.perspectives_locked, not here
		> examples:
			| id | framework        | code             | name (en)          | role       | min_w | max_w | default_w |
			| -- | ---------------- | ---------------- | ------------------ | ---------- | ----- | ----- | --------- |
			| 1  | ET_DIRECTIVE_404 | CUSTOMER         | Customer / Citizen | goal       | 20.00 | 25.00 | 25.00     |
			| 2  | ET_DIRECTIVE_404 | FINANCE          | Finance            | constraint | 10.00 | 15.00 | 15.00     |
			| 3  | ET_DIRECTIVE_404 | INTERNAL_PROCESS | Internal Process   | enabler    | 30.00 | 40.00 | 35.00     |
			| 4  | ET_DIRECTIVE_404 | LEARNING_GROWTH  | Learning & Growth  | enabler    | 20.00 | 30.00 | 25.00     |
			| 9  | RBM_LOGFRAME     | OUTCOME          | Outcomes           | goal       | --    | --    | --        |

	### ScorecardLevel [LINE] -- one tier at which a framework builds scorecards: organisation -> unit -> person
		- id
		- uuid
		- performance_framework_id         -- FK PerformanceFramework -- owning framework
		- code                             -- unique per framework: ORGANISATION, WORK_PROCESS, INDIVIDUAL ...
		- name                             -- jsonb -- each tenant names its own tiers
		- subject_lookup_value_id          -- FK LookupValue (SCORECARD_SUBJECT) -- what its scorecards are about
		- parent_id                        -- FK self nullable -- the level directly above, which it cascades from
		- order                            -- integer -- depth, 1 = top
		- period_type_lookup_value_id      -- FK LookupValue (PERFORMANCE_PERIOD_TYPE) -- planning horizon
		- requires_agreement               -- bool -- a signed PerformanceAgreement is needed before the plan goes live
		- agreement_period_type_lookup_value_id -- FK LookupValue (PERFORMANCE_PERIOD_TYPE) nullable -- re-sign rhythm
		- agreement_counterparty_rule_lookup_value_id -- FK LookupValue (ACCOUNTABILITY_HOLDER_RULE) nullable
		- agreement_counterparty_scorecard_level_id -- FK self nullable -- tier whose head signs
		- agreement_counterparty_mandate_lookup_value_id -- FK LookupValue (PERFORMANCE_MANDATE) nullable
		- perspectives_locked              -- bool -- perspectives and weights come from the parent scorecard
		- planning_mode_lookup_value_id    -- FK LookupValue (PLANNING_MODE) -- who writes a scorecard of this level
		- requires_self_assessment         -- bool -- no submit until its own self-assessment findings exist
		- max_objectives                   -- integer nullable -- overrides the framework guide cap
		- max_measures                     -- integer nullable -- overrides the framework guide cap
		- min_objectives                   -- integer nullable -- overrides the framework minimum for this tier
		- min_measures                     -- integer nullable -- overrides the framework minimum for this tier
		- min_aligned_objectives           -- integer nullable -- objectives that must link to the parent before submit
		- state
		-- UNIQUE (performance_framework_id, code)
		-- CHECK (database): at most one of agreement_counterparty_rule / agreement_counterparty_mandate is set
		-- both NULL = the agreement is signed with Scorecard.supervisor_employee_id
		-- the counterparty level is required when the rule is ancestor_level_head
		-- perspectives_locked = false lets a unit re-weight perspectives when it cascades
		> examples:
			| id | framework        | code         | subject           | parent | order | period    | agree | locked |
			| -- | ---------------- | ------------ | ----------------- | ------ | ----- | --------- | ----- | ------ |
			| 1  | ET_DIRECTIVE_404 | ORGANISATION | entity            | --     | 1     | annual    | false | false  |
			| 2  | ET_DIRECTIVE_404 | WORK_PROCESS | organization_unit | 1      | 2     | annual    | true  | true   |
			| 3  | ET_DIRECTIVE_404 | INDIVIDUAL   | employee          | 2      | 3     | half_year | true  | true   |
			| 4  | ET_DIRECTIVE_404 | PEER_GROUP   | team              | 2      | 3     | quarter   | false | true   |
			| 6  | CORPORATE_BSC    | BOARD        | committee         | --     | 1     | annual    | false | false  |
			| 11 | RBM_LOGFRAME     | PROGRAMME    | initiative        | 10     | 2     | annual    | false | false  |

	### ObjectiveLevel [LINE] -- one tier of the objective tree a framework uses, with the name the tenant gives it
		- id
		- uuid
		- performance_framework_id         -- FK PerformanceFramework -- owning framework
		- code                             -- unique per framework: STRATEGIC_OBJECTIVE, FOCUS_AREA, GOAL ...
		- name                             -- jsonb -- { en: "Specific Objective", am: "ዝርዝር ዓላማ" }
		- depth                            -- integer -- 1 = directly under the perspective or the plan
		- carries_measures                 -- bool -- measures may attach at this tier
		- measures_on_parent               -- bool -- keeps its own measures after children are added; scored on them
		- is_cascaded                      -- bool -- pushed down as is; a unit may not invent objectives of this tier
		- requires_assignment              -- bool -- below the top, needs an approved StrategicObjectiveAssignment
		- state
		-- UNIQUE (performance_framework_id, depth)
		-- the tree itself is StrategicObjective.parent_id / ScorecardObjective.parent_id; this table names tiers
		-- a row's depth = its parent's depth + 1, so no tier can be skipped
		> examples:
			| id | framework        | code                | name (en)           | depth | measures | cascaded | assign |
			| -- | ---------------- | ------------------- | ------------------- | ----- | -------- | -------- | ------ |
			| 1  | ET_DIRECTIVE_404 | GOAL                | Strategic goal      | 1     | true     | true     | true   |
			| 2  | CORPORATE_BSC    | STRATEGIC_OBJECTIVE | Strategic Objective | 1     | false    | true     | false  |
			| 3  | CORPORATE_BSC    | SPECIFIC_OBJECTIVE  | Specific Objective  | 2     | true     | false    | false  |
			| 4  | ET_DIRECTIVE_404 | INDIVIDUAL_GOAL     | Individual goal     | 2     | true     | false    | false  |
			| 5  | DIMENSIONAL_BSC  | FOCUS_AREA          | Focus area          | 1     | true     | true     | true   |


	##1.2 Framework Setup -- /pms/framework-setup (hr_pms-v9.sql 14.1 · 3 tables, ordered by UI tabs)

	-- Supporting rulebook catalogues owned by Designer 1 (3 of 24 tables in section 14.1):
	-- external directives/instruments, weighted initiative-ranking criteria, and record
	-- retention rules. Grouped as tabs under one Setup screen (mirroring D2 Monitoring Setup).

	### PerformanceDirective [REF] -- one external instrument a rulebook or a plan rests on, in one version
		- id
		- uuid
		- code                             -- unique per entity: ET_DIR_404_2021, ET_TYDP_2021_2030
		- name                             -- jsonb -- the title the instrument gives itself
		- directive_number                 -- text nullable -- official number as printed: '404/2021', 'ESDP VI'
		- issuing_body                     -- jsonb nullable -- who issued it: a ministry, the board, an HR committee
		- issued_date                      -- date nullable -- date of issue printed on the instrument
		- instrument_type_lookup_value_id  -- FK LookupValue (POLICY_SOURCE_TYPE) -- directive, plan, strategy ...
		- parent_id                        -- FK self nullable -- the instrument above it, e.g. a national plan
		- effective_from                   -- date -- first day it governs, or the first day of the horizon it covers
		- effective_to                     -- date nullable -- NULL = still in force
		- superseded_by_id                 -- FK self nullable -- the instrument that replaced it
		- summary                          -- jsonb nullable -- what this version changed, or the goals a plan answers
		- entity_id                        -- FK Entity nullable -- NULL = platform seed; set = one organisation's own
		- is_system                        -- bool -- platform-seeded row
		- status_lookup_value_id           -- FK LookupValue (LOOKUP_VALUE_STATUS)
		- user_id
		- state
		-- UNIQUE (entity_id, code) NULLS NOT DISTINCT
		-- the instrument's text attaches through DocumentAttachment ('HR:PerformanceDirective')
		> examples:
			| id | code               | type             | from       | to         | parent | replaced_by | entity |
			| -- | ------------------ | ---------------- | ---------- | ---------- | ------ | ----------- | ------ |
			| 1  | ET_DIR_404_2021    | directive        | 2021-07-08 | --         | --     | --          | --     |
			| 2  | ET_DIR_308_2014    | directive        | 2014-07-08 | 2021-07-07 | --     | 1           | --     |
			| 3  | ET_TYDP_2021_2030  | development_plan | 2021-07-08 | 2030-07-07 | --     | --          | --     |
			| 4  | ET_TRADE_STRAT     | sector_strategy  | 2022-07-08 | 2030-07-07 | 3      | --          | --     |
			| 5  | HALETA_PERF_MANUAL | group_strategy   | 2026-07-08 | --         | --     | --          | 3      |

	### InitiativeCriterion [REF] -- a weighted criterion used to rank initiatives; the strategy link weighs most
		- id
		- uuid
		- performance_framework_id         -- FK PerformanceFramework nullable -- NULL = usable under any framework
		- code                             -- unique business code: STRATEGY_LINK, NPV, TOTAL_COST
		- name                             -- jsonb
		- description                      -- jsonb nullable -- how points are given; high = the preferred outcome
		- weight_percent                   -- numeric(5,2) -- criteria of one framework or entity sum to 100
		- max_points                       -- numeric(6,2) -- top of the points range: 10 or 100
		- entity_id                        -- FK Entity nullable -- NULL = platform seed
		- status_lookup_value_id           -- FK LookupValue (LOOKUP_VALUE_STATUS)
		- user_id
		- state
		-- more criteria may be seeded: CUSTOMER_REQUIREMENTS, NEED, FEASIBILITY, LOW_HANGING_FRUIT, RISK_LEVEL
		> examples:
			| id | code             | name (en)             | weight | max_points | entity_id | state  |
			| -- | ---------------- | --------------------- | ------ | ---------- | --------- | ------ |
			| 1  | STRATEGY_LINK    | Linkage to strategy   | 45.00  | 10.00      | --        | active |
			| 2  | NPV              | Net present value     | 15.00  | 10.00      | --        | active |
			| 3  | TOTAL_COST       | Total cost            | 10.00  | 10.00      | --        | active |
			| 4  | KEY_PERSONNEL    | Resource requirements | 10.00  | 10.00      | --        | active |
			| 5  | TIME_TO_COMPLETE | Time to complete      | 10.00  | 10.00      | --        | active |
			| 6  | DEPENDENCIES     | Dependencies          | 10.00  | 10.00      | --        | active |

	### PerformanceRecordRetentionRule [REF] -- how long one class of PMS record is kept before archive or disposal
		- id
		- uuid
		- code                             -- unique per entity: RET_APPRAISAL, RET_AGREEMENT, RET_EVIDENCE
		- name                             -- jsonb
		- retention_years                  -- integer -- years a record is kept, counted from retention_from
		- record_class                     -- text -- record type, by name: 'Appraisal', 'PerformanceAgreement'
		- performance_framework_id         -- FK PerformanceFramework nullable -- the rulebook version it belongs to
		- retention_from_lookup_value_id   -- FK LookupValue (RETENTION_ANCHOR) -- what the retention clock runs from
		- disposal_action_lookup_value_id  -- FK LookupValue (RETENTION_DISPOSAL) -- what happens when the period ends
		- is_legal_hold_exempt             -- bool -- false = kept past its period while a grievance or appeal uses it
		- note                             -- jsonb nullable -- the legal basis for the period
		- performance_directive_id         -- FK PerformanceDirective nullable -- the instrument imposing it, if any
		- entity_id                        -- FK Entity nullable -- NULL = platform default; tenants may only lengthen
		- is_system                        -- bool -- platform-seeded row
		- status_lookup_value_id           -- FK LookupValue (LOOKUP_VALUE_STATUS)
		- user_id
		- state
		-- UNIQUE (entity_id, record_class) NULLS NOT DISTINCT
		-- deleting a record of record_class inside its retention window is refused, a soft delete included
		> examples:
			| id | code          | record_class                    | years | from            | disposal | entity_id |
			| -- | ------------- | ------------------------------- | ----- | --------------- | -------- | --------- |
			| 1  | RET_APPRAISAL | Appraisal                       | 10    | separation_date | archive  | --        |
			| 2  | RET_AGREEMENT | PerformanceAgreement            | 10    | separation_date | archive  | --        |
			| 3  | RET_ACTUAL    | ScorecardMeasureActual          | 7     | period_end      | archive  | --        |
			| 4  | RET_EVIDENCE  | DocumentAttachment:HR:Appraisal | 10    | separation_date | archive  | --        |
			| 5  | RET_REVIEW    | PerformanceReview               | 5     | period_end      | destroy  | 3         |


	##1.3 Performance Mandates -- /pms/mandates (hr_pms-v9.sql 14.2 · 1 table)

	-- Standing PMS role assignments for committees or units over effective date ranges
	-- (drafting, approval, cascading, evaluation, review, integrity control, grievances).

	### PerformanceMandate [DIST] -- a standing PMS role a committee or a unit holds, over a date range
		- id
		- uuid
		- tenant_id
		- entity_id
		- mandate_lookup_value_id          -- FK LookupValue (PERFORMANCE_MANDATE) -- the role held
		- committee_id                     -- XFK Committee nullable -- the body, when a core committee holds the role
		- organization_unit_id             -- FK OrganizationUnit nullable -- the body, when a unit holds the role
		- scope_organization_unit_id       -- FK OrganizationUnit nullable -- its unit subtree; NULL = the whole entity
		- subject_lookup_value_id          -- FK LookupValue (EVALUATION_SUBJECT) nullable -- NULL = every subject kind
		- effective_from                   -- date -- first day the body holds the role
		- effective_to                     -- date nullable -- NULL = current
		- user_id
		- state
		-- UNIQUE (entity_id, mandate_lookup_value_id, scope_organization_unit_id, subject_lookup_value_id,
		--       effective_from) NULLS NOT DISTINCT
		-- CHECK (database): exactly one of committee_id / organization_unit_id is NOT NULL
		-- date ranges of one key must not overlap (service check); a new holder closes the previous row
		-- to find the holder: the nearest ancestor scope of the subject's unit, effective on the date
		-- subject_lookup_value_id narrows only evaluation and result_approval rows
		> examples:
			| id | ent | mandate          | committee       | unit          | scope | subject           | from       |
			| -- | --- | ---------------- | --------------- | ------------- | ----- | ----------------- | ---------- |
			| 1  | 20  | plan_preparation | --              | 53 (Planning) | --    | --                | 2026-07-08 |
			| 2  | 20  | plan_approval    | 21 (Management) | --            | --    | --                | 2026-07-08 |
			| 3  | 20  | goal_cascading   | 22 (Cascading)  | --            | --    | --                | 2026-07-08 |
			| 4  | 20  | evaluation       | 24 (Licensing)  | --            | 51    | employee          | 2026-07-08 |
			| 5  | 20  | result_approval  | 21 (Management) | --            | --    | organization_unit | 2026-07-08 |
			| 6  | 3   | grievance        | 2 (Grievance)   | --            | --    | --                | 2022-01-10 |


	##1.4 Readiness Checklist -- /pms/readiness (hr_pms-v9.sql 14.1 · 1 table)

	-- Setup prerequisites an institution must satisfy (or waive with reason) before a
	-- framework version can go live and periods start transacting (task S9).

	### PerformanceReadinessItem [DIST] -- one setup prerequisite an institution must meet before it may transact
		- id
		- uuid
		- tenant_id
		- entity_id
		- performance_framework_id         -- FK PerformanceFramework nullable -- version checked; NULL = entity-wide
		- check_lookup_value_id            -- FK LookupValue (READINESS_CHECK) -- what is checked
		- is_blocking                      -- bool -- true = blocks plans and evaluations; false = a warning
		- is_satisfied                     -- bool -- result at last_checked_at; the service sets it, nobody keys it
		- detail                           -- jsonb nullable -- what is missing: 'LEARNING_GROWTH has no default weight'
		- last_checked_at                  -- timestamp nullable -- when the check last ran
		- resolved_at                      -- timestamp nullable -- first time it was satisfied: the go-live evidence
		- resolved_by_employee_id          -- XFK Employee nullable -- who completed the setup
		- waived_at                        -- timestamp nullable -- when a blocking item was waived to let it start
		- waived_by_employee_id            -- XFK Employee nullable -- who waived it
		- waiver_reason                    -- jsonb nullable -- required when waived_at is set
		- order                            -- integer -- display order
		- user_id
		- state
		-- UNIQUE (entity_id, performance_framework_id, check_lookup_value_id) NULLS NOT DISTINCT
		-- an entity with a blocking, unsatisfied, unwaived item may not leave setup
		-- the rows are generated from the READINESS_CHECK catalogue when an institution is onboarded
		> examples:
			| id | framework | check                | blocking | satisfied | detail (en)                       |
			| -- | --------- | -------------------- | -------- | --------- | --------------------------------- |
			| 1  | FTB_404   | fiscal_calendar      | true     | true      | --                                |
			| 2  | FTB_404   | perspective_weights  | true     | true      | --                                |
			| 3  | FTB_404   | forms                | true     | false     | Forms 13 and 17 not registered    |
			| 4  | --        | employee_master      | true     | false     | 12 employees have no job position |
			| 5  | --        | notification_gateway | false    | false     | SMS gateway untested              |


#2 STRATEGY FOUNDATION

	-- Where the organisation stands and its multi-year plan: guiding statements, SWOT/PESTLE
	-- assessment, stakeholder segments and value propositions, themes, objective tree, causal
	-- strategy map, consolidation, and the approved cascade assignment matrix handed to D2.

	##2.1 Strategic Plans -- /pms/strategic-plans (hr_pms-v9.sql 14.2 · 9 tables)

	-- Multi-year plan workspace with tabs for Perspectives, Themes, Assessment (SWOT/PESTLE),
	-- Guiding Statements, and Stakeholder Segments & Value Propositions (task S4).

	### StrategicPlan [DIST] -- a multi-year strategic plan of an organisation; approved through core Workflow
		- id
		- uuid
		- code                             -- from DocumentSequence (SP-2018EC-2022EC)
		- name                             -- jsonb
		- description                      -- jsonb nullable -- summary of the plan
		- tenant_id
		- entity_id
		- performance_framework_id         -- FK PerformanceFramework -- the framework version the plan is built under
		- value_discipline_lookup_value_id -- FK LookupValue (VALUE_DISCIPLINE) nullable -- what it competes on
		- plan_state_lookup_value_id       -- FK LookupValue (STRATEGIC_PLAN_STATE)
		- period_start                     -- date -- first day of the plan
		- period_end                       -- date -- last day of the plan
		- sponsor_employee_id              -- XFK Employee nullable -- executive sponsor: the organisation's head
		- owner_employee_id                -- XFK Employee nullable -- scorecard champion: head of the planning unit
		- organization_unit_id             -- FK OrganizationUnit nullable -- the strategy or planning and M&E unit
		- preparation_committee_id         -- XFK Committee nullable -- the committee that drafts the plan, if any
		- committee_id                     -- XFK Committee nullable -- approves the plan and every cascaded goal
		- cascading_committee_id           -- XFK Committee nullable -- the team that fills the cascade matrices
		- parent_id                        -- FK self nullable -- the higher plan it derives from (group, sector plan)
		- revised_from_id                  -- FK self nullable -- the plan this revision replaces (a new row)
		- revision_reason                  -- jsonb nullable -- why it was revised; required when revised_from_id is set
		- revision_review_id               -- FK PerformanceReview nullable  [FOLLOW-UP MIGRATION] -- review behind it
		- revision_initiated_by_employee_id -- XFK Employee nullable -- who asked for the revision
		- revision_effective_from          -- date nullable -- the day the revised plan takes over
		- locked_at                        -- timestamp nullable -- when locked; then only a revision changes it
		- locked_by_employee_id            -- XFK Employee nullable -- who locked it
		- initiative_budget_ceiling        -- numeric(18,4) nullable -- discretionary initiative money over the plan
		- initiative_budget_currency_id    -- XFK Currency nullable -- currency of the ceiling; required when it is set
		- max_active_initiatives           -- integer nullable -- how many initiatives may run at the same time
		- first_results_due                -- date nullable -- when the initiatives must show their first results
		- workflow_id                      -- XFK Workflow nullable -- the approval instance
		- approved_at                      -- timestamp nullable -- when the plan was approved
		- user_id
		- state
		-- a parent and a child plan align each year through their organisation scorecards
		-- (Scorecard.parent_id and ScorecardObjectiveLink)
		-- the signed plan, consultation minutes and SWOT papers are core DocumentAttachment files
		> examples:
			| id | code             | name (en)          | ent | framework     | plan_state | start      | end        |
			| -- | ---------------- | ------------------ | --- | ------------- | ---------- | ---------- | ---------- |
			| 1  | SP-2018EC-2022EC | Trade Bureau plan  | 20  | FTB_404       | active     | 2026-07-08 | 2031-07-07 |
			| 2  | SP-2026-2028     | Haleta Group plan  | 3   | CORPORATE_BSC | active     | 2026-07-08 | 2029-07-07 |
			| 3  | SP-RETAIL-2026   | Retail growth plan | 7   | CORPORATE_BSC | approved   | 2026-07-08 | 2029-07-07 |
			| 4  | SP-WASH-2026     | WASH programme     | 30  | RBM_LOGFRAME  | active     | 2026-01-01 | 2029-12-31 |
			| 5  | SP-2013EC-2017EC | Previous plan      | 20  | FTB_404       | closed     | 2021-07-08 | 2026-07-07 |

	### StrategicPlanPerspective [LINE] -- a perspective a plan uses, with the weight it chose in the framework's range
		- id
		- uuid
		- tenant_id
		- entity_id
		- strategic_plan_id                -- FK StrategicPlan -- the plan
		- perspective_id                   -- FK Perspective -- the perspective
		- weight_percent                   -- numeric(5,2) nullable -- its weight; NULL if the framework has no weights
		- order                            -- integer -- position on the map (Customer may come first)
		- state
		-- UNIQUE (strategic_plan_id, perspective_id)
		-- the plan's rows reconcile by PerformanceFramework.weight_mode (share_of_parent: they sum to 100.00)
		> examples:
			| id | strategic_plan_id | perspective      | weight | order | state  |
			| -- | ----------------- | ---------------- | ------ | ----- | ------ |
			| 1  | 1                 | CUSTOMER         | 25.00  | 1     | active |
			| 2  | 1                 | FINANCE          | 10.00  | 2     | active |
			| 3  | 1                 | INTERNAL_PROCESS | 40.00  | 3     | active |
			| 4  | 1                 | LEARNING_GROWTH  | 25.00  | 4     | active |
			| 5  | 2                 | FINANCE          | 20.00  | 1     | active |

	### StrategicTheme [LINE] -- a theme or pillar that groups objectives across perspectives; a LogFrame result area
		- id
		- uuid
		- tenant_id
		- entity_id
		- strategic_plan_id                -- FK StrategicPlan -- the plan
		- code                             -- unique per plan (T1, T2)
		- name                             -- jsonb
		- description                      -- jsonb nullable -- what the theme covers
		- strategic_result                 -- jsonb nullable -- the one end state the theme produces when it succeeds
		- category_lookup_value_id         -- FK LookupValue (THEME_CATEGORY) nullable -- kind of theme
		- owner_employee_id                -- XFK Employee nullable -- the theme owner
		- colour                           -- text nullable -- column colour on the strategy map
		- order                            -- integer -- display order
		- state
		> examples:
			| id | strategic_plan_id | code | name (en)                  | owner | order | state  |
			| -- | ----------------- | ---- | -------------------------- | ----- | ----- | ------ |
			| 1  | 1                 | T1   | Service excellence         | 202   | 1     | active |
			| 2  | 1                 | T2   | Good governance            | 201   | 2     | active |
			| 3  | 2                 | T1   | Profitable growth          | 44    | 1     | active |
			| 4  | 2                 | T2   | Operational productivity   | 22    | 2     | active |
			| 5  | 4                 | RA1  | Result area 1: Water       | 302   | 1     | active |
			| 6  | 2                 | T3   | Sustainability             | --    | 3     | active |
			| 7  | 2                 | T4   | Organizational Development | --    | 4     | active |
			| 8  | 2                 | T5   | Global Reach               | --    | 5     | active |

	### StrategicPlanAssessment [LINE] -- a finding of the assessment that opens a plan: a SWOT item, a PESTLE factor
		- id
		- uuid
		- tenant_id
		- entity_id
		- strategic_plan_id                -- FK StrategicPlan -- the plan
		- method_lookup_value_id           -- FK LookupValue (ASSESSMENT_METHOD) -- the model that produced the finding
		- item_type_lookup_value_id        -- FK LookupValue (ASSESSMENT_ITEM_TYPE)
		- pestle_factor_lookup_value_id    -- FK LookupValue (PESTLE_FACTOR) nullable -- PESTLE findings only
		- category_lookup_value_id         -- FK LookupValue (ASSESSMENT_CATEGORY) nullable -- the internal area
		- sub_category                     -- jsonb nullable -- the sub-area, e.g. "Curriculum development"
		- time_frame_from                  -- date nullable -- an opportunity: when its window opens
		- time_frame_to                    -- date nullable -- window closes; an unused one may become a weakness
		- contingency_plan                 -- jsonb nullable -- a threat: what we do if it happens
		- strategic_theme_id               -- FK StrategicTheme nullable -- the theme a strategic issue gave rise to
		- performance_directive_id         -- FK PerformanceDirective nullable -- policy_alignment: instrument answered
		- perspective_id                   -- FK Perspective nullable -- the perspective it lands in, when clear
		- stakeholder_segment_id           -- FK StakeholderSegment nullable  [FOLLOW-UP MIGRATION] -- segment concerned
		- organization_unit_id             -- FK OrganizationUnit nullable -- an internal finding limited to one unit
		- title                            -- jsonb -- the finding in one line, as printed on the SWOT grid
		- body                             -- jsonb nullable -- the finding in full
		- evidence                         -- jsonb nullable -- what it rests on: survey, audit, report, minutes
		- impact_lookup_value_id           -- FK LookupValue (ASSESSMENT_IMPACT) nullable -- how much it matters
		- likelihood_lookup_value_id       -- FK LookupValue (ASSESSMENT_IMPACT) nullable -- opportunities, threats
		- priority                         -- integer nullable -- rank inside its item type after the workshop vote
		- source_assessment_id             -- FK self nullable -- the previous plan's finding this one carries forward
		- order                            -- integer -- display order
		- state
		-- CHECK (app-level): pestle_factor only when method = pestle; category only on strength / weakness;
		--   likelihood and contingency_plan only on opportunity / threat; time_frame only on opportunity
		-- likelihood with impact ranks the risk of an opportunity or a threat
		-- a mandate statement is a StrategicPlanStatement of type mandate; a mandate_requirement row here is
		--   what the mandate analysis found the organisation must do
		-- on a balanced_scorecard framework a plan cannot leave consultation without assessment rows
		> examples:
			| id | method        | item_type        | pestle | seg | title (en)                      | impact | likely |
			| -- | ------------- | ---------------- | ------ | --- | ------------------------------- | ------ | ------ |
			| 1  | swot          | weakness         | --     | --  | File passes four desks by hand  | high   | --     |
			| 2  | swot          | strength         | --     | --  | Inspectors trained, certified   | medium | --     |
			| 3  | pestle        | threat           | legal  | --  | Licensing may move to regions   | high   | medium |
			| 4  | swot          | pain             | --     | 1   | Traders queue twice per licence | high   | --     |
			| 5  | swot          | enabler          | --     | --  | Fibre reaches every branch      | medium | --     |
			| 6  | policy_review | policy_alignment | --     | --  | GTP II obliges one-stop service | --     | --     |
			| 8  | swot          | strategic_issue  | --     | --  | Licence online before regions?  | --     | --     |

	### StrategicPlanAssessmentItemLink [LINE] -- a SWOT finding that a pain, enabler or strategic issue is built from
		- id
		- uuid
		- tenant_id
		- entity_id
		- strategic_plan_assessment_id     -- FK StrategicPlanAssessment -- the composite: a pain, enabler or issue
		- source_assessment_id             -- FK StrategicPlanAssessment -- the SWOT row it is built from
		- note                             -- jsonb nullable -- how this source contributes
		- state
		-- UNIQUE (strategic_plan_assessment_id, source_assessment_id)
		-- both rows belong to the same strategic plan; no self-link
		-- the composite is a pain, an enabler or a strategic issue; a pain draws on weakness or threat rows,
		-- an enabler on strength or opportunity rows
		> examples:
			| id | composite                        | source                       | state  |
			| -- | -------------------------------- | ---------------------------- | ------ |
			| 1  | 4 (traders queue twice)          | 1 (file moves between desks) | active |
			| 2  | 4 (traders queue twice)          | 3 (law may move licensing)   | active |
			| 3  | 5 (fibre in every branch)        | 2 (inspectors certified)     | active |
			| 4  | 8 (issue: licence online first?) | 3 (law may move licensing)   | active |
			| 5  | 8 (issue: licence online first?) | 1 (file moves between desks) | active |

	### StrategicPlanStatement [LINE] -- a guiding statement of a plan: mission, vision, a core value, destination, BHAG
		- id
		- uuid
		- tenant_id
		- entity_id
		- strategic_plan_id                -- FK StrategicPlan -- the plan
		- statement_type_lookup_value_id   -- FK LookupValue (PLAN_STATEMENT_TYPE)
		- title                            -- jsonb nullable -- short name of a value or destination area: "Integrity"
		- body                             -- jsonb -- the statement text
		- company_value_lookup_value_id    -- FK LookupValue (COMPANY_VALUE) nullable -- core_value rows: HR value
		- horizon_date                     -- date nullable -- vision, destination, BHAG: when it must be true
		- order                            -- integer -- display order
		- state
		-- company_value_lookup_value_id points at the same culture value HR Recognition uses
		> examples:
			| id | plan | type        | title (en)        | body (en)                                   | horizon    |
			| -- | ---- | ----------- | ----------------- | ------------------------------------------- | ---------- |
			| 1  | 1    | mission     | --                | Fair, modern and transparent trade services | --         |
			| 2  | 1    | vision      | --                | A licence completed in one visit by 2022 EC | 2030-07-07 |
			| 3  | 1    | core_value  | Accountability    | We answer for every decision we take        | --         |
			| 4  | 2    | destination | Customers in 2029 | 1.2 m customers; 60 % of sales digital      | 2029-07-07 |
			| 5  | 4    | destination | Communities       | 180 kebeles with safely-managed water       | 2029-12-31 |

	### StakeholderSegment [LINE] -- a customer or stakeholder group a plan identifies
		- id
		- uuid
		- tenant_id
		- entity_id
		- strategic_plan_id                -- FK StrategicPlan -- the plan
		- code                             -- unique per plan (SEG-TRADER, SEG-STUDENT)
		- name                             -- jsonb
		- description                      -- jsonb nullable -- who exactly is in the group
		- segment_type_lookup_value_id     -- FK LookupValue (STAKEHOLDER_SEGMENT_TYPE)
		- is_customer                      -- bool -- true = Customer perspective; false = answered to, not served
		- size_estimate                    -- numeric(18,4) nullable -- how many they are, when known
		- influence_rank                   -- integer nullable -- 1 = most influential; see StakeholderSegmentRating
		- owner_employee_id                -- XFK Employee nullable -- who owns the relationship
		- order                            -- integer -- display order
		- state
		-- UNIQUE (strategic_plan_id, code)
		> examples:
			| id | plan | code        | name (en)              | segment_type | is_customer | owner | state  |
			| -- | ---- | ----------- | ---------------------- | ------------ | ----------- | ----- | ------ |
			| 1  | 1    | SEG-TRADER  | Licensed traders       | customer     | true        | 202   | active |
			| 2  | 1    | SEG-MOTRADE | Ministry of Trade      | regulator    | false       | 201   | active |
			| 3  | 2    | SEG-SHOPPER | Retail shoppers        | customer     | true        | 44    | active |
			| 4  | 4    | SEG-HH      | Rural households, Afar | beneficiary  | true        | 302   | active |
			| 5  | 4    | SEG-DONOR   | WASH donor consortium  | donor        | false       | 301   | active |

	### StakeholderValueProposition [LINE] -- what a segment values, is promised, requires or will not accept
		- id
		- uuid
		- tenant_id
		- entity_id
		- stakeholder_segment_id           -- FK StakeholderSegment -- the segment
		- proposition_type_lookup_value_id -- FK LookupValue (VALUE_PROPOSITION_TYPE)
		- attribute_lookup_value_id        -- FK LookupValue (VALUE_ATTRIBUTE) nullable -- the value-grid column
		- product_service                  -- jsonb nullable -- the product or service it is about: "Licence issuance"
		- statement                        -- jsonb -- what they value, or what we commit to give
		- perspective_id                   -- FK Perspective nullable -- where answering it shows up
		- priority                         -- integer nullable -- rank inside the segment
		- is_published                     -- bool -- true = published to the people it is made to (a citizens' charter)
		- published_at                     -- timestamp nullable -- when it was published
		- published_until                  -- date nullable -- when it lapses or is replaced; NULL = still published
		- service_standard                 -- jsonb nullable -- measurable standard: "a licence in one working day"
		- order                            -- integer -- display order
		- state
		-- the measure that proves delivery is reached through the objective raised for it:
		-- StrategicObjectiveAssessment -> StrategicObjective -> StrategicObjectiveMeasure
		> examples:
			| id | segment       | type         | statement (en)                          | perspective      | prio |
			| -- | ------------- | ------------ | --------------------------------------- | ---------------- | ---- |
			| 1  | 1 SEG-TRADER  | expectation  | A licence in one visit, with no broker  | CUSTOMER         | 1    |
			| 2  | 1 SEG-TRADER  | dissatisfier | Being asked for the same document twice | CUSTOMER         | 2    |
			| 3  | 1 SEG-TRADER  | promise      | Published standard, named case officer  | CUSTOMER         | 3    |
			| 4  | 2 SEG-MOTRADE | requirement  | Quarterly compliance report in 15 days  | INTERNAL_PROCESS | 1    |
			| 5  | 4 SEG-HH      | expectation  | A working water point within 30 minutes | OUTCOME          | 1    |

	### StakeholderSegmentRating [LINE] -- one attribute a segment is rated on, on the High / Medium / Low scale
		- id
		- uuid
		- tenant_id
		- entity_id
		- stakeholder_segment_id           -- FK StakeholderSegment -- the segment
		- attribute_lookup_value_id        -- FK LookupValue (STAKEHOLDER_ATTRIBUTE) -- the attribute rated
		- rating_scale_point_id            -- FK RatingScalePoint -- the point given (scale use stakeholder_attribute)
		- note                             -- jsonb nullable -- why this rating
		- state
		-- UNIQUE (stakeholder_segment_id, attribute_lookup_value_id)
		> examples:
			| id | segment       | attribute          | rating | note (en)                                 | state  |
			| -- | ------------- | ------------------ | ------ | ----------------------------------------- | ------ |
			| 1  | 1 SEG-TRADER  | revenue_impact     | High   | licence fees are the bureau's own revenue | active |
			| 2  | 1 SEG-TRADER  | influence          | Medium | organised, but no power over us by law    | active |
			| 3  | 1 SEG-TRADER  | urgency            | High   | a late licence stops a business trading   | active |
			| 4  | 2 SEG-MOTRADE | mandate_importance | High   | our mandate is delegated from it          | active |
			| 5  | 2 SEG-MOTRADE | contact_frequency  | Medium | quarterly reporting cycle                 | active |


	##2.2 Objectives & Strategy Map -- /pms/strategy-map (hr_pms-v9.sql 14.2 · 5 tables)

	-- Strategic objective tree, cause-and-effect links on the strategy map canvas, primary/extra
	-- theme tags, consolidation into corporate objectives, and assessment traceability (task S5).

	### StrategicObjective [LINE] -- an objective or result of a plan: a box on the strategy map, a LogFrame row
		- id
		- uuid
		- tenant_id
		- entity_id
		- strategic_plan_id                -- FK StrategicPlan -- the plan
		- strategic_plan_perspective_id    -- FK StrategicPlanPerspective nullable -- NULL only without perspectives
		- parent_id                        -- FK self nullable -- LogFrame nesting: output under outcome; NULL = flat
		- objective_level_id               -- FK ObjectiveLevel nullable -- its tier; depth = the parent's depth + 1
		- scope_lookup_value_id            -- FK LookupValue (OBJECTIVE_SCOPE) nullable -- theme map or corporate (NULL)
		- introduced_at_scorecard_level_id -- FK ScorecardLevel nullable -- the tier where it first appears
		- code                             -- unique per plan (C1, F2, IP3, LG1)
		- name                             -- jsonb -- short and verb-first: "Increase customer satisfaction"
		- statement                        -- jsonb nullable -- 2-3 sentences: what, why it matters, how it is reached
		- expected_result                  -- jsonb nullable -- the result expected from it
		- objective_kind_lookup_value_id   -- FK LookupValue (OBJECTIVE_KIND) nullable
		- result_level_lookup_value_id     -- FK LookupValue (RESULT_LEVEL) nullable
		- category_lookup_value_id         -- FK LookupValue (OBJECTIVE_CATEGORY) nullable -- building-block tag
		- weight_percent                   -- numeric(5,2) nullable -- by weight_mode: parent share or points of total
		- absolute_weight_percent          -- numeric(7,4) nullable -- its weight as a share of the whole plan
		- cascade_type_lookup_value_id     -- FK LookupValue (OBJECTIVE_CASCADE_TYPE) nullable -- how it travels down
		- rollup_method_lookup_value_id    -- FK LookupValue (ROLLUP_METHOD) nullable -- how child results combine
		- owner_employee_id                -- XFK Employee nullable -- the owner-coordinator
		- assumptions_risks                -- jsonb nullable -- assumptions and risks (LogFrame column 4)
		- order                            -- integer -- display order
		- state
		-- UNIQUE (strategic_plan_id, code)
		-- the primary theme is the StrategicObjectiveTheme row with is_primary = true
		-- the lead unit is the approved StrategicObjectiveAssignment row with role lead, valid on the date
		> examples:
			| id | plan | perspective      | code | name (en)                           | kind     | weight | owner |
			| -- | ---- | ---------------- | ---- | ----------------------------------- | -------- | ------ | ----- |
			| 1  | 1    | CUSTOMER         | C1   | Increase customer satisfaction      | outcome  | 15.00  | 202   |
			| 2  | 1    | INTERNAL_PROCESS | IP1  | Shorten licence processing time     | activity | 14.00  | 202   |
			| 3  | 1    | LEARNING_GROWTH  | LG1  | Build a rent-seeking-free workforce | activity | 10.00  | 201   |
			| 4  | 2    | FINANCE          | F1   | Increase Revenue                    | outcome  | 8.00   | 44    |
			| 5  | 4    | OUTCOME          | OC1  | Households use safely-managed water | outcome  | --     | 302   |

	### StrategicObjectiveLink [LINE] -- a cause -> effect arrow on the strategy map
		- id
		- uuid
		- tenant_id
		- entity_id
		- strategic_plan_id                -- FK StrategicPlan -- the plan
		- cause_objective_id               -- FK StrategicObjective -- the driver: "if we ..."
		- effect_objective_id              -- FK StrategicObjective -- the result: "... then ..."
		- strength_lookup_value_id         -- FK LookupValue (OBJECTIVE_LINK_STRENGTH) nullable
		- lag_months                       -- integer nullable -- expected delay before the effect shows
		- hypothesis                       -- jsonb nullable -- the if-then sentence, tested at review meetings
		- validation_lookup_value_id       -- FK LookupValue (LINK_VALIDATION) nullable -- verdict once results exist
		- validated_in_review_id           -- FK PerformanceReview nullable  [FOLLOW-UP MIGRATION] -- review that ruled
		- validation_note                  -- jsonb nullable -- the evidence: which measures moved, over what lag
		- state
		-- UNIQUE (cause_objective_id, effect_objective_id)
		-- both objectives belong to strategic_plan_id; no self-link
		-- a plan's links form no cycle, and no arrow points down (effect perspective order <= the cause's)
		-- warn, do not block, when an objective leads to no objective whose theme row has delivers_result
		> examples:
			| id | plan | cause    | effect  | strength | lag | hypothesis (en)                                        |
			| -- | ---- | -------- | ------- | -------- | --- | ------------------------------------------------------ |
			| 1  | 1    | 3 (LG1)  | 2 (IP1) | strong   | 6   | Staff free of rent-seeking process files without delay |
			| 2  | 1    | 2 (IP1)  | 1 (C1)  | strong   | 3   | Faster licences raise customer satisfaction            |
			| 3  | 2    | 9 (IP2)  | 4 (F1)  | moderate | 6   | Fewer stock-outs lift same-store sales                 |
			| 4  | 2    | 11 (LG1) | 9 (IP2) | moderate | 9   | Trained store managers forecast demand better          |
			| 5  | 4    | 14 (OP1) | 5 (OC1) | strong   | 12  | Working water points lead to household use             |

	### StrategicObjectiveTheme [LINE] -- a theme an objective serves: its primary theme plus any further theme
		- id
		- uuid
		- tenant_id
		- entity_id
		- strategic_objective_id           -- FK StrategicObjective -- the objective
		- strategic_theme_id               -- FK StrategicTheme -- the theme
		- is_primary                       -- bool -- the objective's primary theme; exactly one per objective
		- delivers_result                  -- bool -- true = top of the theme's map; delivers its strategic result
		- state
		-- UNIQUE (strategic_objective_id, strategic_theme_id)
		> examples:
			| id | strategic_objective      | strategic_theme                | is_primary | state  |
			| -- | ------------------------ | ------------------------------ | ---------- | ------ |
			| 1  | 6 (Cost reduction)       | 6 (Sustainability)             | true       | active |
			| 2  | 6 (Cost reduction)       | 7 (Organizational Development) | false      | active |
			| 3  | 4 (Increase Revenue)     | 8 (Global Reach)               | true       | active |
			| 4  | 7 (Healthy finances)     | 7 (Organizational Development) | true       | active |
			| 5  | 8 (Market share & brand) | 8 (Global Reach)               | true       | active |

	### StrategicObjectiveConsolidation [LINE] -- a theme objective merged into a corporate objective
		- id
		- uuid
		- tenant_id
		- entity_id
		- strategic_plan_id                -- FK StrategicPlan -- the plan both objectives belong to
		- theme_objective_id               -- FK StrategicObjective -- the source objective, scope theme
		- corporate_objective_id           -- FK StrategicObjective -- the corporate objective it was merged into
		- note                             -- jsonb nullable -- what the corporate one carries, or what was dropped
		- state
		-- UNIQUE (theme_objective_id, corporate_objective_id)
		-- both objectives belong to strategic_plan_id; theme_objective_id has scope theme,
		-- corporate_objective_id has scope corporate or NULL
		-- the plan cannot be approved while a theme objective has no row here
		> examples:
			| id | plan | theme_objective                   | corporate_objective                  | state  |
			| -- | ---- | --------------------------------- | ------------------------------------ | ------ |
			| 1  | 6    | T1-4 Improve curriculum relevance | C7 Enhance quality of education      | active |
			| 2  | 6    | T1-5 Improve teaching methods     | C7 Enhance quality of education      | active |
			| 3  | 6    | T3-9 Strengthen industry linkage  | C7 Enhance quality of education      | active |
			| 4  | 6    | T3-9 Strengthen industry linkage  | C10 Expand partnerships              | active |
			| 5  | 6    | T4-2 Improve service timeliness   | C3 Increase stakeholder satisfaction | active |

	### StrategicObjectiveAssessment [LINE] -- an assessment finding an objective answers
		- id
		- uuid
		- tenant_id
		- entity_id
		- strategic_objective_id           -- FK StrategicObjective -- the objective raised
		- strategic_plan_assessment_id     -- FK StrategicPlanAssessment -- the finding it answers
		- contribution_lookup_value_id     -- FK LookupValue (ASSESSMENT_IMPACT) nullable -- how much of it closes
		- note                             -- jsonb nullable -- remark
		- state
		-- UNIQUE (strategic_objective_id, strategic_plan_assessment_id)
		-- both rows belong to the same strategic plan
		-- a finding with no row here is a gap in the strategy; the plan report shows it
		> examples:
			| id | strategic_objective          | strategic_plan_assessment         | contribution | state  |
			| -- | ---------------------------- | --------------------------------- | ------------ | ------ |
			| 1  | 2 (IP1 shorten licence)      | 1 (file moves between four desks) | high         | active |
			| 2  | 2 (IP1 shorten licence)      | 4 (traders queue twice)           | high         | active |
			| 3  | 1 (C1 customer satisfaction) | 4 (traders queue twice)           | medium       | active |
			| 4  | 3 (LG1 rent-seeking-free)    | 8 (issue: licence online first?)  | medium       | active |
			| 5  | 2 (IP1 shorten licence)      | 6 (GTP II one-stop service)       | high         | active |


	##2.3 Cascade Assignments -- /pms/cascade-assignments (hr_pms-v9.sql 14.2 · 1 table)

	-- Approved "who carries which objective" matrix (shares sum to 100%) and plan
	-- approval-readiness check; feeds D2 scorecard cascading (task S7 -> handoff to B3).

	### StrategicObjectiveAssignment [LINE] -- one cell of the "who carries which objective" matrix
		- id
		- uuid
		- tenant_id
		- entity_id
		- strategic_objective_id           -- FK StrategicObjective -- the objective (any tier)
		- organization_unit_id             -- FK OrganizationUnit nullable -- target: a unit
		- scorecard_level_id               -- FK ScorecardLevel nullable -- target: every scorecard of a tier at once
		- job_position_id                  -- FK JobPosition nullable -- target: a role; new holders inherit it
		- staff_category_lookup_value_id   -- FK LookupValue (STAFF_CATEGORY) nullable -- target: HR staff class
		- role_lookup_value_id             -- FK LookupValue (OBJECTIVE_ASSIGNMENT_ROLE)
		- allocation_percent               -- numeric(5,2) nullable -- share of the parent's weight this target carries
		- significance_lookup_value_id     -- FK LookupValue (CASCADE_SIGNIFICANCE) nullable -- significance test result
		- effective_from                   -- date -- first day the target carries it; defaults to the plan start
		- effective_to                     -- date nullable -- NULL = plan end; a reallocation closes the row
		- assignment_state_lookup_value_id -- FK LookupValue (CASCADE_ASSIGNMENT_STATE)
		- approved_at                      -- timestamp nullable -- when it was approved
		- note                             -- jsonb nullable -- committee remark; required when rejected
		- state
		-- UNIQUE (strategic_objective_id, organization_unit_id, scorecard_level_id, job_position_id,
		--       staff_category_lookup_value_id, effective_from) NULLS NOT DISTINCT
		-- CHECK (database): exactly one of organization_unit_id / scorecard_level_id / job_position_id /
		--   staff_category_lookup_value_id is NOT NULL
		-- the cascading committee proposes a row; StrategicPlan.committee_id approves or rejects it
		-- the allocations of one objective sum to 100.00 and none is over 100.00; NULL on a common objective
		-- a unit scorecard is pre-filled only from approved rows; a row also covers the unit's descendants
		-- (OrganizationUnit.path) unless a descendant has its own row
		-- a row cannot be deleted once a scorecard holds objectives cascaded from it
		> examples:
			| id | strategic_objective        | unit            | role        | from       | to         | assign_state |
			| -- | -------------------------- | --------------- | ----------- | ---------- | ---------- | ------------ |
			| 1  | 41 (Increase sales volume) | 72 (COO)        | lead        | 2026-07-08 | --         | approved     |
			| 2  | 43 (Efficient resources)   | 71 (CTO)        | lead        | 2026-07-08 | --         | approved     |
			| 3  | 43 (Efficient resources)   | 72 (COO)        | contributor | 2026-07-08 | 2027-07-07 | approved     |
			| 4  | 52 (Enhance ISMS)          | 73 (CISO)       | lead        | 2026-07-08 | --         | approved     |
			| 5  | 2 (IP1 shorten licence)    | 51 (Licensing)  | lead        | 2026-07-08 | --         | approved     |
			| 6  | 3 (LG1)                    | 52 (Inspection) | contributor | 2026-07-08 | --         | proposed     |


#3 MEASURES & INITIATIVES

	-- Reusable measure (KPI) definitions and accountability chains, strategic plan objective
	-- bindings and long-range/BHAG targets, plus the initiatives portfolio, weighted ranking,
	-- objective x initiative matrix, budgets, milestones, requirements, and responsibilities.

	##3.1 Measure Dictionary -- /pms/measures (hr_pms-v9.sql 14.3 · 2 tables)

	-- Global effective-dated KPI catalogue and owner/collector/validator/verifier chain.
	-- Separated from placement per schema rule 4 (task S3 -> handoff to D2 B1 by 22 Dec).

	### Measure [DIST] -- one performance measure (KPI) and its data dictionary; effective-dated
		- id
		- uuid
		- code                             -- unique per entity (C01, IP04); a measure keeps one code in every unit
		- name                             -- jsonb -- short name
		- description                      -- jsonb -- what it is, what it comes from, why it drives the strategy
		- tenant_id
		- entity_id
		- perspective_id                   -- FK Perspective nullable -- usual home; a placement may sit in another
		- indicator_type_lookup_value_id   -- FK LookupValue (MEASURE_INDICATOR_TYPE) -- lag or lead; required
		- frequency_lookup_value_id        -- FK LookupValue (MEASURE_FREQUENCY)
		- unit_lookup_value_id             -- FK LookupValue (MEASURE_UNIT)
		- dimension_lookup_value_id        -- FK LookupValue (MEASURE_DIMENSION) nullable -- placements inherit it
		- currency_id                      -- XFK Currency nullable -- set when the unit is currency
		- decimals                         -- integer -- display precision; -1 = show the stored value as it is
		- polarity_lookup_value_id         -- FK LookupValue (MEASURE_POLARITY)
		- range_min                        -- numeric(18,4) nullable -- low end of the range that scores 100
		- range_max                        -- numeric(18,4) nullable -- high end of that range
		- scoring_method_lookup_value_id   -- FK LookupValue (MEASURE_SCORING_METHOD)
		- score_cap_percent                -- numeric(6,2) nullable -- achievement ceiling: 100 = no reward above target
		- score_floor_percent              -- numeric(6,2) nullable -- achievement floor; NULL = framework floor, else 0
		- tolerance_value                  -- numeric(18,4) nullable -- allowed miss before the score is 0 (own unit)
		- tolerance_percent                -- numeric(7,2) nullable -- the same tolerance as a % of the target
		- rating_scale_id                  -- FK RatingScale nullable -- qualitative measures only
		- aggregation_lookup_value_id      -- FK LookupValue (MEASURE_AGGREGATION) -- roll-up over time and units
		- formula                          -- jsonb nullable -- machine formula, PayrollFormula grammar; NULL = keyed
		- formula_text                     -- jsonb nullable -- the calculation in words, printed on the scorecard
		- kpi_id                           -- XFK Report Kpi nullable -- set = computed in the Report module (KpiValue)
		- data_source                      -- jsonb nullable -- system, report, file or line the figure comes from
		- means_of_verification            -- jsonb nullable -- how an outsider can check the figure
		- collection_method_lookup_value_id -- FK LookupValue (DATA_COLLECTION_METHOD) nullable -- how data is gathered
		- collection_criteria_set_id       -- FK EvaluationCriteriaSet nullable -- questionnaire or checklist used
		- collection_instruction           -- jsonb nullable -- how the tool is filled, by whom and when
		- requires_evidence                -- bool -- true = a reading needs an attached document to become final
		- evidence_threshold_percent       -- numeric(7,2) nullable -- evidence required only from this achievement %
		- availability_lag_days            -- integer nullable -- days after period end until the data is ready
		- data_quality_lookup_value_id     -- FK LookupValue (MEASURE_DATA_QUALITY) nullable
		- yellow_below_percent             -- numeric(6,2) nullable -- overrides StatusBand for this measure
		- red_below_percent                -- numeric(6,2) nullable -- overrides StatusBand for this measure
		- is_proxy                         -- bool -- true = stands in for a result that cannot be measured directly yet
		- proxy_for_measure_id             -- FK self nullable -- the real measure this proxy stands in for
		- proxy_note                       -- jsonb nullable -- what the proxy approximates and why
		- is_diagnostic                    -- bool -- true = monitored only, never weighted
		- is_shared                        -- bool -- true = other entities of the tenant may place it
		- effective_from                   -- date -- first day this definition applies
		- effective_to                     -- date nullable -- NULL = current
		- superseded_by_id                 -- FK self nullable -- successor after a change of formula, frequency or unit
		- change_reason                    -- jsonb nullable -- why the definition changed
		- user_id
		- state
		-- UNIQUE (entity_id, code) WHERE effective_to IS NULL
		-- owner and collector are MeasureAccountability rows; only canManageMeasure may insert or supersede
		-- a Report Kpi computes and shows a number; a Measure adds placement, weights, targets and scoring
		> examples:
			| id | code | name (en)                   | entity | unit     | polarity         | scoring       | cap    |
			| -- | ---- | --------------------------- | ------ | -------- | ---------------- | ------------- | ------ |
			| 1  | C01  | Customer satisfaction index | 20     | percent  | higher_is_better | capped_linear | 100.00 |
			| 2  | IP01 | Avg licence processing days | 20     | days     | lower_is_better  | capped_linear | 100.00 |
			| 3  | F01  | Total Revenue               | 3      | currency | higher_is_better | tiered        | 120.00 |
			| 4  | IP07 | Stock cover days            | 7      | days     | within_range     | binary        | 100.00 |
			| 5  | OC1a | % households, safe water    | 30     | percent  | higher_is_better | linear        | --     |

	### MeasureAccountability [LINE] -- one accountability role on a measure: a person, position, unit or committee
		- id
		- uuid
		- tenant_id
		- entity_id
		- measure_id                       -- FK Measure nullable -- set = the default chain on the definition
		- scorecard_measure_id             -- FK ScorecardMeasure nullable  [FOLLOW-UP MIGRATION] -- placement override
		- role_lookup_value_id             -- FK LookupValue (MEASURE_ROLE) -- owner, collector, validator, verifier ...
		- employee_id                      -- XFK Employee nullable -- a named person
		- job_position_id                  -- FK JobPosition nullable -- the position holding it when no person is named
		- organization_unit_id             -- FK OrganizationUnit nullable -- a unit holds it
		- committee_id                     -- XFK Committee nullable -- a committee holds it
		- holder_rule_lookup_value_id      -- FK LookupValue (ACCOUNTABILITY_HOLDER_RULE) nullable -- per placement
		- holder_scorecard_level_id        -- FK ScorecardLevel nullable -- tier of the ancestor_level_head holder
		- requires_signoff                 -- bool -- true = the holder must sign a reading before it counts
		- order                            -- integer -- place in the chain: collect 1, validate 2, verify 3
		- is_required                      -- bool -- true = a missing holder keeps the reading from being final
		- effective_from                   -- date -- first day the role applies
		- effective_to                     -- date nullable -- NULL = current
		- state
		-- UNIQUE (measure_id, scorecard_measure_id, role_lookup_value_id, order, effective_from) NULLS NOT DISTINCT;
		--       date ranges of one such key must not overlap
		-- CHECK (database): exactly one of measure_id / scorecard_measure_id is NOT NULL, and exactly one of
		--   employee_id / job_position_id / organization_unit_id / committee_id / holder_rule_lookup_value_id
		-- at most one current validator and one current verifier per measure or placement; collectors may be many
		> examples:
			| id | measure | placement       | role      | employee | position | unit | signoff | order | from       |
			| -- | ------- | --------------- | --------- | -------- | -------- | ---- | ------- | ----- | ---------- |
			| 1  | 1 (C01) | --              | owner     | 202      | --       | --   | false   | 1     | 2026-07-08 |
			| 2  | 1 (C01) | --              | collector | 203      | --       | --   | false   | 2     | 2026-07-08 |
			| 3  | 1 (C01) | --              | validator | --       | --       | 53   | true    | 3     | 2026-07-08 |
			| 4  | 1 (C01) | --              | verifier  | 201      | --       | --   | true    | 4     | 2026-07-08 |
			| 5  | --      | 14 (C01, OU 51) | validator | 205      | --       | --   | true    | 3     | 2026-07-08 |


	##3.2 Objective Measures & Targets -- /pms/objective-measures (hr_pms-v9.sql 14.3 · 2 tables)

	-- Plan-level bindings selecting measures for strategic objectives with weights, baselines,
	-- and multi-year, horizon, stretch, or BHAG target ramps (task S6).

	### StrategicObjectiveMeasure [LINE] -- one measure chosen for a strategic objective, with its weight and baseline
		- id
		- uuid
		- tenant_id
		- entity_id
		- strategic_objective_id           -- FK StrategicObjective -- the objective
		- measure_id                       -- FK Measure -- the measure chosen
		- weight_percent                   -- numeric(5,2) nullable -- share or points, per weight_mode
		- baseline_value                   -- numeric(18,4) nullable -- the starting point the target is measured from
		- baseline_date                    -- date nullable -- date of the baseline figure
		- baseline_text                    -- jsonb nullable -- a state, not a number: "no system in place"
		- baseline_note                    -- jsonb nullable -- remark, e.g. "no baseline: first survey in 2018EC"
		- targets_cumulative               -- bool -- true = yearly targets are running totals (40, 80, 120)
		- order                            -- integer -- display order
		- state
		-- UNIQUE (strategic_objective_id, measure_id)
		-- every objective needs at least one measure before the plan is approved (service check); a
		--   non-diagnostic measure (Measure.is_diagnostic = false) also needs a target
		> examples:
			| id | objective | measure | weight | baseline_value | baseline_date | state  |
			| -- | --------- | ------- | ------ | -------------- | ------------- | ------ |
			| 1  | 1 (C1)    | C01     | 15.00  | 62.0000        | 2026-06-30    | active |
			| 2  | 2 (IP1)   | IP01    | 9.80   | 9.0000         | 2026-06-30    | active |
			| 3  | 2 (IP1)   | IP02    | 4.20   | 45.0000        | 2026-06-30    | active |
			| 4  | 41 (F1.1) | F01     | 4.00   | 74338920.0000  | 2026-07-07    | active |
			| 5  | 5 (OC1)   | OC1a    | --     | 31.0000        | 2025-12-31    | active |

	### MeasureTarget [LINE] -- one long-range target of a plan measure: a plan year, the horizon, a stretch or a BHAG
		- id
		- uuid
		- tenant_id
		- entity_id
		- strategic_objective_measure_id   -- FK StrategicObjectiveMeasure -- the plan measure
		- target_type_lookup_value_id      -- FK LookupValue (TARGET_TYPE)
		- period_start                     -- date -- first day of the plan year or horizon
		- period_end                       -- date -- last day of the plan year or horizon
		- target_operator_lookup_value_id  -- FK LookupValue (TARGET_OPERATOR) nullable -- NULL = read from the polarity
		- target_basis_lookup_value_id     -- FK LookupValue (TARGET_BASIS) nullable -- NULL = absolute
		- target_delta_percent             -- numeric(7,2) nullable -- change required against the basis: +10 % = 10.00
		- target_text                      -- jsonb nullable -- a target that is not a number: "policy approved"
		- target_value                     -- numeric(18,4) nullable -- NULL = not set yet; weighted ones need it
		- target_value_max                 -- numeric(18,4) nullable -- upper bound when the operator is between
		- rationale                        -- jsonb nullable -- why this number
		- source_lookup_value_id           -- FK LookupValue (TARGET_SOURCE) nullable
		- budget_value                     -- numeric(18,4) nullable -- comparative: budget
		- prior_year_value                 -- numeric(18,4) nullable -- comparative: last year
		- benchmark_value                  -- numeric(18,4) nullable -- comparative: best in class or competitor
		- benchmark_note                   -- jsonb nullable -- who the benchmark is
		- revised_from_id                  -- FK self nullable -- the earlier target this row replaces
		- superseded_at                    -- timestamp nullable -- when it stopped being current; NULL = current
		- change_reason                    -- jsonb nullable -- why it changed; required when revised_from_id is set
		- state
		-- UNIQUE (strategic_objective_measure_id, target_type_lookup_value_id, period_start)
		--       WHERE superseded_at IS NULL
		-- a changed target is a new row; the old row keeps superseded_at as history
		-- annual scorecards (14.5) copy the matching yearly row into ScorecardMeasure / ScorecardMeasureTarget
		-- at most one horizon row per plan measure, spanning the plan; the plan cannot be approved while a
		--   non-diagnostic measure has neither a horizon row nor a yearly row for every plan year
		> examples:
			| id | measure | type        | from       | to         | target_value   | source             | benchmark |
			| -- | ------- | ----------- | ---------- | ---------- | -------------- | ------------------ | --------- |
			| 1  | 1       | incremental | 2026-07-08 | 2027-07-07 | 70.0000        | baseline_trend     | --        |
			| 2  | 1       | incremental | 2027-07-08 | 2028-07-07 | 76.0000        | baseline_trend     | --        |
			| 3  | 1       | horizon     | 2026-07-08 | 2031-07-07 | 90.0000        | government_mandate | 92.0000   |
			| 4  | 4       | incremental | 2026-07-08 | 2027-07-07 | 299501000.0000 | executive_decision | --        |
			| 5  | 5       | horizon     | 2026-01-01 | 2029-12-31 | 75.0000        | donor_agreement    | --        |


	##3.3 Strategic Initiatives -- /pms/initiatives (hr_pms-v9.sql 14.4 · 7 tables)

	-- Programmes, projects, and major activities closing the baseline-to-target gap, with
	-- budget requests, objective links, milestones, requirements, owners, and ranking scores (task S8).

	### StrategicInitiative [DIST] -- one programme, project, major activity or reform; approval via core Workflow
		- id
		- uuid
		- code                             -- from DocumentSequence (INI-2026-0007)
		- name                             -- jsonb
		- scope                            -- jsonb nullable -- description and scope
		- rationale                        -- jsonb nullable -- why it matters: the opportunity it takes
		- deliverables                     -- jsonb nullable -- summary list of deliverables, as the plan prints it
		- origin_lookup_value_id           -- FK LookupValue (INITIATIVE_ORIGIN) nullable -- where the idea came from
		- assessment_item_id               -- FK StrategicPlanAssessment nullable -- the weakness or threat it answers
		- tenant_id
		- entity_id
		- strategic_plan_id                -- FK StrategicPlan -- the plan it serves
		- parent_id                        -- FK self nullable -- the programme a project belongs to
		- initiative_type_lookup_value_id  -- FK LookupValue (INITIATIVE_TYPE)
		- initiative_state_lookup_value_id -- FK LookupValue (INITIATIVE_STATE)
		- start_date                       -- date nullable -- planned start
		- end_date                         -- date nullable -- planned end
		- currency_id                      -- XFK Currency nullable -- required once the initiative has a budget
		- net_present_value                -- numeric(18,4) nullable -- economic fit; NULL where it is not commercial
		- internal_rate_of_return          -- numeric(7,4) nullable -- IRR in percent
		- payback_months                   -- integer nullable -- months until the investment is paid back
		- net_fte_impact                   -- numeric(8,2) nullable -- net change in full-time staff
		- dependencies                     -- jsonb nullable -- what it depends on
		- risks                            -- jsonb nullable -- key risks and their mitigation
		- internal_impact                  -- jsonb nullable -- effect on employees and processes
		- external_impact                  -- jsonb nullable -- effect on customers, suppliers and citizens
		- cut_impact_lookup_value_id       -- FK LookupValue (INITIATIVE_CUT_IMPACT) nullable -- for budget cuts
		- priority_score                   -- numeric(7,3) nullable -- snapshot of the weighted InitiativeScore total
		- progress_percent                 -- numeric(5,2) -- rolled up from the milestones
		- post_audit_note                  -- jsonb nullable -- did it deliver the expected benefit
		- decision_note                    -- jsonb nullable -- why the state last changed
		- workflow_id                      -- XFK Workflow nullable -- approval instance
		- user_id
		- state
		-- decision_note is required when the state becomes eliminated, cancelled or on_hold
		-- files (business case, project document, donor agreement): DocumentAttachment ('HR:StrategicInitiative')
		> examples:
			| id | code          | name (en)             | entity | type           | status      | priority | progress |
			| -- | ------------- | --------------------- | ------ | -------------- | ----------- | -------- | -------- |
			| 1  | INI-2026-0001 | One-window licensing  | 20     | reform         | in_progress | 8.100    | 35.00    |
			| 2  | INI-2026-0002 | Customer charter      | 20     | major_activity | approved    | 6.900    | 0.00     |
			| 3  | INI-2026-0007 | Demand forecasting    | 7      | project        | in_progress | 6.350    | 20.00    |
			| 4  | INI-2026-0008 | Store manager academy | 7      | programme      | prioritised | 5.950    | 0.00     |
			| 5  | INI-2026-0011 | Borehole rehab, Afar  | 30     | project        | in_progress | --       | 55.00    |

	### InitiativeBudgetLine [LINE] -- one budget request per fiscal year and nature; rolls up by objective and theme
		- id
		- uuid
		- tenant_id
		- entity_id
		- strategic_initiative_id          -- FK StrategicInitiative -- the initiative
		- fiscal_year_start                -- date nullable -- first day of the budget year; NULL = a whole-plan total
		- budget_nature_lookup_value_id    -- FK LookupValue (BUDGET_NATURE) nullable -- NULL = not yet split
		- requested_amount                 -- numeric(18,4) -- amount requested
		- approved_amount                  -- numeric(18,4) nullable -- amount approved
		- spent_amount                     -- numeric(18,4) nullable -- written back by the budget / accounting module
		- currency_id                      -- XFK Currency -- currency of the amounts
		- note                             -- jsonb nullable -- remark
		- state
		-- UNIQUE (strategic_initiative_id, fiscal_year_start, budget_nature_lookup_value_id) NULLS NOT DISTINCT
		-- one whole-plan total per initiative, or one row per year and nature, never both
		-- Accounting reads these rows as its source; PMS never posts money
		> examples:
			| id | initiative | year_start | nature    | requested    | approved     | spent       | currency |
			| -- | ---------- | ---------- | --------- | ------------ | ------------ | ----------- | -------- |
			| 1  | 1          | 2026-07-08 | operating | 850000.0000  | 800000.0000  | 240000.0000 | ETB      |
			| 2  | 1          | 2026-07-08 | capital   | 2400000.0000 | 2000000.0000 | 650000.0000 | ETB      |
			| 3  | 3          | 2026-07-08 | capital   | 3750000.0000 | 3750000.0000 | 900000.0000 | ETB      |
			| 4  | 4          | 2026-07-08 | operating | 1250000.0000 | --           | --          | ETB      |
			| 5  | 5          | 2026-01-01 | operating | 185000.0000  | 185000.0000  | 101000.0000 | USD      |

	### StrategicObjectiveInitiative [LINE] -- one cell of the objective x initiative matrix
		- id
		- uuid
		- tenant_id
		- entity_id
		- strategic_objective_id           -- FK StrategicObjective -- the objective served
		- strategic_initiative_id          -- FK StrategicInitiative -- the initiative
		- measure_id                       -- FK Measure nullable -- the measure the initiative should move
		- impact_rating_scale_point_id     -- FK RatingScalePoint nullable -- strategic impact: High, Medium or Low
		- impact_note                      -- jsonb nullable -- why that impact
		- budget_share_percent             -- numeric(5,2) nullable -- share of the initiative budget for this objective
		- state
		-- UNIQUE (strategic_initiative_id, strategic_objective_id)
		-- an initiative that supports no objective is a candidate for elimination
		-- money lives only on InitiativeBudgetLine; objective and plan budgets come from budget_share_percent
		> examples:
			| id | initiative | objective | measure | impact | budget_share_% | state  |
			| -- | ---------- | --------- | ------- | ------ | -------------- | ------ |
			| 1  | 1          | 2 (IP1)   | IP01    | High   | 70.00          | active |
			| 2  | 1          | 1 (C1)    | C01     | Medium | 30.00          | active |
			| 3  | 2          | 1 (C1)    | C01     | High   | --             | active |
			| 4  | 3          | 9 (IP2)   | IP07    | High   | --             | active |
			| 5  | 5          | 14 (OP1)  | --      | High   | --             | active |

	### InitiativeMilestone [LINE] -- one key milestone or deliverable of an initiative
		- id
		- uuid
		- tenant_id
		- entity_id
		- strategic_initiative_id          -- FK StrategicInitiative -- the initiative
		- name                             -- jsonb
		- deliverable                      -- jsonb nullable -- what is handed over
		- weight_percent                   -- numeric(5,2) nullable -- share of the initiative's progress
		- due_date                         -- date nullable -- NULL = no date set yet
		- completed_at                     -- timestamp nullable -- when it was done
		- milestone_state_lookup_value_id  -- FK LookupValue (MILESTONE_STATE)
		- responsible_employee_id          -- XFK Employee nullable -- who delivers it
		- order                            -- integer -- display order
		- state
		> examples:
			| id | initiative | name (en)                 | weight | due_date   | status      | responsible | state  |
			| -- | ---------- | ------------------------- | ------ | ---------- | ----------- | ----------- | ------ |
			| 1  | 1          | Process redesign approved | 20.00  | 2026-09-30 | done        | 202         | active |
			| 2  | 1          | Front desk refurbished    | 30.00  | 2026-12-31 | in_progress | 204         | active |
			| 3  | 1          | One-window service live   | 50.00  | 2027-03-31 | pending     | 202         | active |
			| 4  | 3          | Vendor selected           | 20.00  | 2026-09-15 | done        | 14          | active |
			| 5  | 5          | 12 boreholes fixed        | 60.00  | 2026-11-30 | in_progress | 302         | active |

	### InitiativeRequirement [LINE] -- one thing an initiative needs: money, people, space, equipment, support ...
		- id
		- uuid
		- tenant_id
		- entity_id
		- strategic_initiative_id          -- FK StrategicInitiative -- the initiative
		- requirement_type_lookup_value_id -- FK LookupValue (INITIATIVE_REQUIREMENT_TYPE)
		- name                             -- jsonb -- what is needed: "Two senior process analysts"
		- description                      -- jsonb nullable -- details
		- quantity                         -- numeric(18,4) nullable -- how much or how many
		- unit_lookup_value_id             -- FK LookupValue (MEASURE_UNIT) nullable -- how the quantity is counted
		- amount                           -- numeric(18,4) nullable -- money value, when it has one
		- currency_id                      -- XFK Currency nullable -- currency of amount
		- employee_id                      -- XFK Employee nullable -- personnel only: the person committed
		- role                             -- jsonb nullable -- personnel only: what the person does on the initiative
		- allocation_percent               -- numeric(5,2) nullable -- personnel only: share of working time
		- organization_unit_id             -- FK OrganizationUnit nullable -- the unit that must provide it
		- committee_id                     -- XFK Committee nullable -- the body whose decision is needed
		- needed_by                        -- date nullable -- when it must be in place
		- start_date                       -- date nullable -- from when it is needed
		- end_date                         -- date nullable -- until when it is needed
		- is_secured                       -- bool -- true = in place; unsecured after needed_by is a risk flag
		- secured_at                       -- timestamp nullable -- when it was secured
		- note                             -- jsonb nullable -- remark
		- order                            -- integer -- display order
		- state
		-- CHECK (app-level): employee_id, role and allocation_percent are set only when the type is personnel
		-- the money request is InitiativeBudgetLine; a budget row here records only that the money must exist
		> examples:
			| id | initiative | type               | name (en)                | person | needed_by  | secured |
			| -- | ---------- | ------------------ | ------------------------ | ------ | ---------- | ------- |
			| 1  | 1          | personnel          | Initiative lead          | 202    | 2026-07-08 | true    |
			| 2  | 1          | personnel          | Process analyst          | 204    | 2026-07-08 | true    |
			| 3  | 1          | facility_space     | Land, one-window hall    | --     | 2026-10-01 | false   |
			| 4  | 1          | management_support | Council charter decision | --     | 2026-09-01 | false   |
			| 5  | 3          | equipment          | Forecasting servers      | --     | 2026-09-15 | false   |

	### InitiativeResponsibility [LINE] -- one party answerable for an initiative
		- id
		- uuid
		- tenant_id
		- entity_id
		- strategic_initiative_id          -- FK StrategicInitiative -- the initiative
		- role_lookup_value_id             -- FK LookupValue (INITIATIVE_RESPONSIBILITY_ROLE) -- owner, leader, funder
		- organization_unit_id             -- FK OrganizationUnit nullable -- a unit holds the role
		- employee_id                      -- XFK Employee nullable -- a named person holds it
		- job_position_id                  -- FK JobPosition nullable -- the position holding it when no person is named
		- committee_id                     -- XFK Committee nullable -- a committee holds it
		- party_id                         -- XFK Party nullable -- outside party: donor, contractor, ministry
		- is_primary                       -- bool -- true = the holder of this role; exactly one per role
		- responsibility                   -- jsonb nullable -- what exactly this party answers for
		- effective_from                   -- date -- first day of the responsibility
		- effective_to                     -- date nullable -- NULL = to the end of the initiative
		- assignment_state_lookup_value_id -- FK LookupValue (CASCADE_ASSIGNMENT_STATE) -- proposed, then decided
		- approved_at                      -- timestamp nullable -- when the committee decided
		- decision_note                    -- jsonb nullable -- committee remark; required when rejected
		- state
		-- UNIQUE (strategic_initiative_id, role_lookup_value_id, organization_unit_id, employee_id, job_position_id,
		--       committee_id, party_id, effective_from) NULLS NOT DISTINCT
		-- CHECK (database): exactly one of organization_unit_id / employee_id / job_position_id / committee_id /
		--   party_id is NOT NULL
		-- at most one is_primary row per initiative and role: it is the owner, leader, lead unit or funder
		-- a unit scorecard may carry an activity of an initiative only if the initiative is approved to that unit
		--   or an ancestor (OrganizationUnit.path); scorecards are pre-filled only from approved rows
		-- at most one lead party per initiative per date
		> examples:
			| id | initiative | role            | unit | employee | party | primary | from       |
			| -- | ---------- | --------------- | ---- | -------- | ----- | ------- | ---------- |
			| 1  | 1          | executive_owner | --   | 201      | --    | true    | 2026-07-08 |
			| 2  | 1          | leader          | --   | 202      | --    | true    | 2026-07-08 |
			| 3  | 1          | implementing    | 51   | --       | --    | true    | 2026-07-08 |
			| 4  | 1          | supporting      | 53   | --       | --    | false   | 2026-07-08 |
			| 5  | 5          | funder          | --   | --       | 9001  | true    | 2026-02-01 |

	### InitiativeScore [LINE] -- one criterion score of an initiative; the weighted total ranks it for funding
		- id
		- uuid
		- tenant_id
		- entity_id
		- strategic_initiative_id          -- FK StrategicInitiative -- the initiative
		- initiative_criterion_id          -- FK InitiativeCriterion -- the criterion scored
		- points                           -- numeric(6,2) -- from 0 up to InitiativeCriterion.max_points
		- weighted_score                   -- numeric(7,3) -- points x criterion weight / 100, frozen
		- note                             -- jsonb nullable -- remark
		- user_id                          -- XFK User -- who scored
		- state
		-- UNIQUE (strategic_initiative_id, initiative_criterion_id)
		> examples:
			| id | initiative | criterion        | points | weighted_score | state  |
			| -- | ---------- | ---------------- | ------ | -------------- | ------ |
			| 1  | 3          | STRATEGY_LINK    | 7.00   | 3.150          | active |
			| 2  | 3          | NPV              | 5.00   | 0.750          | active |
			| 3  | 3          | TOTAL_COST       | 5.00   | 0.500          | active |
			| 4  | 3          | KEY_PERSONNEL    | 8.00   | 0.800          | active |
			| 5  | 3          | DEPENDENCIES     | 3.00   | 0.300          | active |
			| 6  | 3          | TIME_TO_COMPLETE | 8.50   | 0.850          | active |


#4 GOVERNANCE & MIGRATION

	-- Integrity scan findings, directive compliance cases, external integration endpoints and
	-- message monitoring, and legacy spreadsheet migration batches (journey J8, tasks S10 & S11).

	##4.1 Integrity Checks -- /pms/integrity-checks (hr_pms-v9.sql 14.8 · 1 table)

	-- Cross-section table owned by Designer 1 (1 of 18 tables in section 14.8; the remaining
	-- 17 belong to Designer 3): integrity findings on plans, results, or distributions (task S11).

	### PerformanceIntegrityCheck [DIST] -- one integrity finding on a plan, a result or a distribution
		- id
		- uuid
		- code                             -- from DocumentSequence (PIC-2018EC-0007)
		- tenant_id
		- entity_id
		- performance_period_id            -- FK PerformancePeriod -- the period examined
		- check_type_lookup_value_id       -- FK LookupValue (INTEGRITY_CHECK_TYPE) -- what was detected
		- check_state_lookup_value_id      -- FK LookupValue (INTEGRITY_CHECK_STATE)
		- severity_lookup_value_id         -- FK LookupValue (ASSESSMENT_IMPACT) nullable -- how much it matters
		- organization_unit_id             -- FK OrganizationUnit nullable -- the unit the finding concerns
		- employee_id                      -- XFK Employee nullable -- the person, when the finding is about one result
		- scorecard_id                     -- FK Scorecard nullable -- the plan, for a weight or alignment finding
		- scorecard_evaluation_id          -- FK ScorecardEvaluation nullable -- the unit or institutional result
		- appraisal_id                     -- FK Appraisal nullable -- the personal result in question
		- appraisal_calibration_id         -- FK AppraisalCalibration nullable -- the session, for a distribution breach
		- finding                          -- jsonb -- what was found, with the figures that show it
		- evidence                         -- jsonb nullable -- the comparison it rests on, so it can be re-checked
		- detected_at                      -- timestamp -- when it was raised
		- detected_by_employee_id          -- XFK Employee nullable -- who raised it; NULL = the system's own scan
		- is_automatic                     -- bool -- true = raised by a scheduled consistency scan
		- raised_by_committee_id           -- XFK Committee nullable -- committee with the integrity_control mandate
		- returned_evaluation_at           -- timestamp nullable -- when the evaluation was sent back for correction
		- resolution                       -- jsonb nullable -- what was decided: explanation accepted, score fixed ...
		- resolved_by_employee_id          -- XFK Employee nullable -- who resolved it
		- resolved_at                      -- timestamp nullable -- when it was resolved
		- user_id
		- state
		-- CHECK (database): at least one of organization_unit_id, employee_id, scorecard_id,
		--   scorecard_evaluation_id, appraisal_id, appraisal_calibration_id is NOT NULL
		-- an open, high-severity finding on a result blocks that result's PerformanceConsequence rows until
		--   it is dismissed or corrected
		-- a DirectiveComplianceCase names the finding it grew from (performance_integrity_check_id);
		--   this table never points at the case
		-- the detection itself (cross-level deltas, distributions, evidence counts) is a Report-module query
		> examples:
			| id | check_type                | sev    | unit | emp | finding (en)                   | check_state  |
			| -- | ------------------------- | ------ | ---- | --- | ------------------------------ | ------------ |
			| 1  | cross_level_inconsistency | high   | 52   | --  | Unit 94.1 vs staff avg 68.3    | under_review |
			| 2  | score_inflation           | high   | 52   | --  | 9 of 14 very high; guide 1     | upheld       |
			| 3  | missing_evidence          | medium | 51   | 205 | 4 measures >100 %, no evidence | corrected    |
			| 4  | weight_total_breach       | low    | 53   | --  | Perspectives total 97.50       | corrected    |
			| 5  | unsigned_agreement        | medium | 51   | 206 | No signed agreement            | open         |


	##4.2 Compliance Cases -- /pms/compliance-cases (hr_pms-v9.sql 14.10 · 1 table)

	-- Recorded failures to execute the performance management system itself, with corrective
	-- actions and optional referral to HR discipline (task S11).

	### DirectiveComplianceCase [DIST] -- one recorded failure to run the performance system itself
		- id
		- uuid
		- code                             -- from DocumentSequence (DCC-2018EC-0004)
		- tenant_id
		- entity_id
		- performance_period_id            -- FK PerformancePeriod nullable -- NULL = a failure that spans periods
		- performance_directive_id         -- FK PerformanceDirective nullable -- the instrument breached
		- case_type_lookup_value_id        -- FK LookupValue (COMPLIANCE_CASE_TYPE) -- what was not done
		- case_state_lookup_value_id       -- FK LookupValue (COMPLIANCE_CASE_STATE)
		- organization_unit_id             -- FK OrganizationUnit nullable -- the unit answerable
		- employee_id                      -- XFK Employee nullable -- the official answerable, if one person's duty
		- subject_ref_type                 -- text nullable -- type of the record the case is about (see below)
		- subject_ref_id                   -- integer nullable -- id of that record
		- performance_integrity_check_id   -- FK PerformanceIntegrityCheck nullable -- the upheld finding it came from
		- description                      -- jsonb -- what was required, what happened, and when it was due
		- reported_by_employee_id          -- XFK Employee nullable -- who raised it
		- reported_at                      -- timestamp -- when it was raised
		- reviewed_by_committee_id         -- XFK Committee nullable -- the body that examined it
		- finding                          -- jsonb nullable -- what the review concluded
		- corrective_action                -- jsonb nullable -- what the unit must do, and by when
		- corrective_due_date              -- date nullable -- deadline for the corrective action
		- corrective_completed_at          -- timestamp nullable -- when the corrective action was done
		- disciplinary_case_id             -- FK DisciplinaryCase nullable -- the HR case opened when it is referred
		- decided_by_employee_id           -- XFK Employee nullable -- who decided the case
		- decided_at                       -- timestamp nullable -- when it was decided
		- workflow_id                      -- XFK Workflow nullable -- approval instance
		- user_id
		- state
		-- CHECK (database): organization_unit_id IS NOT NULL OR employee_id IS NOT NULL
		-- subject_ref_type: Scorecard | PerformanceAgreement | Appraisal | ScorecardEvaluation
		-- a case closes when the corrective action is done, not when time passes
		-- evidence attaches via DocumentAttachment ('HR:DirectiveComplianceCase')
		> examples:
			| id | code            | period       | case_type          | unit | emp | case_state             | disc |
			| -- | --------------- | ------------ | ------------------ | ---- | --- | ---------------------- | ---- |
			| 1  | DCC-2018EC-0001 | PP-2018EC-H1 | late_planning      | 52   | 207 | substantiated          | --   |
			| 2  | DCC-2018EC-0002 | PP-2018EC-H1 | unsigned_agreement | 51   | 202 | closed                 | --   |
			| 3  | DCC-2018EC-0003 | PP-2018EC-H1 | score_manipulation | 52   | 207 | referred_to_discipline | 31   |
			| 4  | DCC-2018EC-0004 | PP-2018EC    | missing_review     | 53   | 208 | under_review           | --   |
			| 5  | DCC-2017EC-0009 | PP-2017EC-H2 | non_implementation | 54   | 210 | closed                 | 27   |


	##4.3 Integrations -- /pms/integrations (hr_pms-v9.sql 14.10 · 2 tables)

	-- External system endpoints (secret-store references only, never credentials) and the
	-- inbound/outbound message queue monitor with retry and manual export (task S10).

	### PerformanceIntegrationEndpoint [DIST] -- one external system the organisation exchanges performance data with
		- id
		- uuid
		- code                             -- unique per entity (HRMS_MAIN, PAYROLL_FED)
		- name                             -- jsonb
		- tenant_id
		- entity_id
		- target_lookup_value_id           -- FK LookupValue (INTEGRATION_TARGET) -- which system
		- direction_lookup_value_id        -- FK LookupValue (INTEGRATION_DIRECTION)
		- endpoint_url                     -- text nullable -- where it is reached; NULL = export by hand only
		- auth_reference                   -- text nullable -- key name in the platform secret store, never a credential
		- mapping                          -- jsonb nullable -- field map between PMS and the target system
		- mapping_version                  -- integer -- raised on every map change; each message records it
		- is_active                        -- bool -- false = messages queue but are not sent (paused)
		- allow_manual_export              -- bool -- true = a signed PDF or CSV may be exported by hand instead
		- retry_limit                      -- integer nullable -- attempts before a message is parked as failed
		- retry_backoff_seconds            -- integer nullable -- wait between attempts
		- last_success_at                  -- timestamp nullable -- last successful exchange (health view)
		- last_failure_at                  -- timestamp nullable -- last failed exchange
		- last_tested_at                   -- timestamp nullable -- last connection test; required before activation
		- user_id
		- state
		-- UNIQUE (entity_id, code)
		-- no token, password or key is ever stored in a PMS column
		-- the transport (HTTP, queue, file drop, retry schedule) is the platform integration layer and
		-- common/Contracts/, not PMS
		> examples:
			| id | code        | ent | target          | direction | map_v | active | manual | retries |
			| -- | ----------- | --- | --------------- | --------- | ----- | ------ | ------ | ------- |
			| 1  | HRMS_MAIN   | 20  | hrms            | inbound   | 3     | true   | false  | 5       |
			| 2  | PAYROLL_FED | 20  | payroll         | outbound  | 2     | true   | true   | 5       |
			| 3  | PROMOTION   | 20  | promotion       | outbound  | 1     | true   | true   | 3       |
			| 4  | HRMS_GROUP  | 3   | hrms            | inbound   | 1     | true   | false  | 5       |
			| 5  | MOPS_PORTAL | 20  | ministry_portal | outbound  | 1     | false  | true   | --      |

	### PerformanceIntegrationMessage [DIST] -- one exchange with an external system: what went or came, and the result
		- id
		- uuid
		- tenant_id
		- entity_id
		- performance_integration_endpoint_id -- FK PerformanceIntegrationEndpoint -- where it went or came from
		- message_state_lookup_value_id    -- FK LookupValue (INTEGRATION_MESSAGE_STATE)
		- idempotency_key                  -- text -- makes a resend safe, e.g. 'consequence:17:step_increment'
		- source_ref_type                  -- text nullable -- type of the record it is about (see below)
		- source_ref_id                    -- integer nullable -- id of that record
		- employee_id                      -- XFK Employee nullable -- the person it concerns, copied for search
		- payload                          -- jsonb nullable -- what was sent or received; never secrets
		- mapping_version                  -- integer nullable -- the endpoint mapping version it was built with
		- attempt_count                    -- integer -- how many times it was tried
		- last_attempt_at                  -- timestamp nullable -- last attempt
		- next_attempt_at                  -- timestamp nullable -- next retry; NULL = no more automatic attempts
		- response_code                    -- text nullable -- what the far side returned
		- response_payload                 -- jsonb nullable -- the reply body, with its confirmation reference
		- error_message                    -- jsonb nullable -- why it failed, in words a clerk can act on
		- acknowledged_at                  -- timestamp nullable -- when the far side confirmed; only this means done
		- exported_at                      -- timestamp nullable -- when it was exported by hand (state manual_export)
		- exported_by_employee_id          -- XFK Employee nullable -- who exported it by hand
		- user_id
		- state
		-- UNIQUE (performance_integration_endpoint_id, idempotency_key)
		-- source_ref_type: PerformanceConsequence | IncentiveAward | Appraisal | Employee
		-- the exported file attaches via DocumentAttachment ('HR:PerformanceIntegrationMessage')
		-- money never leaves through PMS: a payroll message requests a transaction and records its confirmation
		> examples:
			| id | endpoint    | message_state | idempotency_key              | emp | attempts | acknowledged_at      |
			| -- | ----------- | ------------- | ---------------------------- | --- | -------- | -------------------- |
			| 1  | 2 PAYROLL   | acknowledged  | consequence:17:recognition   | 204 | 1        | 2027-02-02T09:00:00Z |
			| 2  | 2 PAYROLL   | failed        | consequence:21:recognition   | 206 | 5        | --                   |
			| 3  | 3 PROMOTION | manual_export | consequence:19:demotion      | 208 | 0        | --                   |
			| 4  | 1 HRMS      | acknowledged  | hrms:employee:204:2027-01-15 | 204 | 1        | 2027-01-15T06:00:00Z |
			| 5  | 2 PAYROLL   | queued        | award:1:settlement           | 44  | 0        | --                   |


	##4.4 Legacy Import -- /pms/legacy-import (hr_pms-v9.sql 14.10 · 3 tables)

	-- Reusable spreadsheet column mappings, migration batch runs with reconciliation and
	-- approval, and row-level validation/correction grids (task S10).

	### LegacyImportMapping [REF] -- a reusable column map from a legacy spreadsheet layout to the PMS tables
		- id
		- uuid
		- code                             -- unique per entity (XLS_F10_2014EC, XLS_BEHAVIOUR_6M)
		- name                             -- jsonb
		- record_type_lookup_value_id      -- FK LookupValue (LEGACY_RECORD_TYPE) -- what the sheet holds
		- performance_form_template_id     -- FK PerformanceFormTemplate nullable -- the form the sheet copies
		- header_row                       -- integer nullable -- the row that holds the headings
		- first_data_row                   -- integer nullable -- first row of data
		- sheet_name                       -- text nullable -- the worksheet to read
		- column_map                       -- jsonb -- spreadsheet column -> PMS field, with any transform
		- value_map                        -- jsonb nullable -- legacy words -> lookup values, e.g. {"ከፍተኛ": "HIGH"}
		- validation_rules                 -- jsonb nullable -- checks a row must pass before import (weights total 100)
		- entity_id                        -- FK Entity nullable -- NULL = a platform map for a common directive form
		- is_system                        -- bool -- platform-seeded row
		- status_lookup_value_id           -- FK LookupValue (LOOKUP_VALUE_STATUS)
		- user_id
		- state
		-- UNIQUE (entity_id, code) NULLS NOT DISTINCT
		> examples:
			| id | code           | name (en)                           | record_type      | form | sheet     | ent |
			| -- | -------------- | ----------------------------------- | ---------------- | ---- | --------- | --- |
			| 1  | XLS_F10_2014EC | Form 10 executor scorecard, 2014 EC | scorecard        | 3    | Plan      | --  |
			| 2  | XLS_RESULT_6M  | Six-month result sheet              | half_year_result | --   | Result    | --  |
			| 3  | XLS_BEHAVIOUR  | Behavioural evaluation sheet        | behaviour_result | 4    | Behaviour | --  |
			| 4  | XLS_STAFF      | Employee master list                | employee_master  | --   | Staff     | 20  |
			| 5  | XLS_TEAM_6M    | Team six-month scorecard            | scorecard        | --   | Team      | 20  |

	### LegacyImportBatch [DIST] -- one migration run: one file, one mapping, one approval, one outcome
		- id
		- uuid
		- code                             -- from DocumentSequence (IMP-2026-0003)
		- name                             -- jsonb nullable -- what is being imported
		- tenant_id
		- entity_id                        -- FK Entity -- the institution the history belongs to
		- legacy_import_mapping_id         -- FK LegacyImportMapping -- the column map used
		- record_type_lookup_value_id      -- FK LookupValue (LEGACY_RECORD_TYPE) -- frozen from the mapping at run time
		- performance_period_id            -- FK PerformancePeriod nullable -- the period the records belong to, if one
		- source_period_label              -- text nullable -- the period as the file names it ('2014 EC first half')
		- batch_state_lookup_value_id      -- FK LookupValue (IMPORT_BATCH_STATE)
		- source_file_name                 -- text nullable -- name of the uploaded file
		- source_row_count                 -- integer nullable -- rows found in the file
		- valid_row_count                  -- integer nullable -- rows that passed validation
		- invalid_row_count                -- integer nullable -- rows that failed and need correction
		- imported_row_count               -- integer nullable -- rows committed
		- source_total                     -- numeric(18,4) nullable -- control total the file states (sum, headcount)
		- imported_total                   -- numeric(18,4) nullable -- the same total computed from what was committed
		- is_reconciled                    -- bool -- true = imported totals agree with the source totals
		- is_read_only                     -- bool -- true = history: never re-scored or edited (default for history)
		- counts_for_escalation            -- bool -- true = these imported periods count toward escalation rules
		- validation_report                -- jsonb nullable -- errors found, grouped by kind
		- reconciliation_report            -- jsonb nullable -- where source and imported totals differ, line by line
		- uploaded_by_employee_id          -- XFK Employee nullable -- who uploaded the file
		- uploaded_at                      -- timestamp nullable -- when it was uploaded
		- validated_at                     -- timestamp nullable -- when it was validated
		- approved_by_employee_id          -- XFK Employee nullable -- who approved the commit
		- approved_at                      -- timestamp nullable -- when it was approved; required before commit
		- committed_at                     -- timestamp nullable -- when the rows were committed
		- rolled_back_at                   -- timestamp nullable -- when a wrong batch was rolled back as a unit
		- workflow_id                      -- XFK Workflow nullable -- approval instance
		- user_id
		- state
		-- a batch reaches committed only from previewed or pending_approval, with approved_at set and
		-- is_reconciled true (or a recorded reconciliation exception)
		-- every Appraisal, ScorecardEvaluation and AnnualAppraisalSummary row a batch creates carries
		-- legacy_import_batch_id: the batch can be rolled back, and history stays apart from measured results
		> examples:
			| id | code          | record_type      | period     | batch_state | valid | invalid | imported | recon |
			| -- | ------------- | ---------------- | ---------- | ----------- | ----- | ------- | -------- | ----- |
			| 1  | IMP-2026-0001 | employee_master  | --         | committed   | 214   | 0       | 214      | true  |
			| 2  | IMP-2026-0002 | scorecard        | 2016 EC H1 | committed   | 191   | 7       | 191      | true  |
			| 3  | IMP-2026-0003 | half_year_result | 2016 EC H1 | previewed   | 186   | 12      | --       | false |
			| 4  | IMP-2026-0004 | half_year_result | 2017 EC H2 | rejected    | 140   | 63      | --       | false |
			| 5  | IMP-2026-0005 | scorecard        | FY2025     | draft       | --    | --      | --       | false |

	### LegacyImportRow [LINE] -- one line of an uploaded file: what it said, what it became, what went wrong
		- id
		- uuid
		- tenant_id
		- entity_id
		- legacy_import_batch_id           -- FK LegacyImportBatch -- the batch
		- source_row_number                -- integer -- line number in the file, for error messages
		- source_data                      -- jsonb -- the raw cells as read, keyed by column letter; never changed
		- mapped_data                      -- jsonb nullable -- the line after the column and value maps: the preview
		- row_state_lookup_value_id        -- FK LookupValue (IMPORT_ROW_STATE)
		- validation_errors                -- jsonb nullable -- what failed, per field
		- employee_id                      -- XFK Employee nullable -- the employee the line resolved to
		- organization_unit_id             -- FK OrganizationUnit nullable -- the unit it resolved to
		- performance_team_id              -- FK PerformanceTeam nullable -- the team, for a team sheet
		- created_ref_type                 -- text nullable -- type of the record the line created (see below)
		- created_ref_id                   -- integer nullable -- id of that record
		- corrected_by_employee_id         -- XFK Employee nullable -- who fixed an invalid line by hand
		- corrected_at                     -- timestamp nullable -- when it was fixed
		- correction_note                  -- jsonb nullable -- what was changed and on whose authority
		- state
		-- UNIQUE (legacy_import_batch_id, source_row_number)
		-- source_data never changes; a correction writes mapped_data and correction_note
		-- created_ref_type: Appraisal | ScorecardEvaluation | AnnualAppraisalSummary | Scorecard | Employee
		> examples:
			| id | batch | row | row_state | emp | validation_errors (en)                   | created_ref   | fixed_by |
			| -- | ----- | --- | --------- | --- | ---------------------------------------- | ------------- | -------- |
			| 1  | 3     | 7   | valid     | 204 | --                                       | --            | --       |
			| 2  | 3     | 8   | invalid   | --  | Employee id 0455 not found               | --            | --       |
			| 3  | 3     | 9   | corrected | 205 | Band "ጥሩ" not mapped -> mapped to MEDIUM | --            | 203      |
			| 4  | 2     | 14  | imported  | 206 | --                                       | Scorecard 412 | --       |
			| 5  | 2     | 15  | skipped   | 213 | Duplicate of row 11                      | --            | 203      |
