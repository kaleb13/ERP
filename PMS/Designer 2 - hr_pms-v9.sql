-- =============================================================================
--  Haleta ERP -- Human Resources (HR) Module Schema
--  Section 14 -- Performance Management System (PMS / Balanced Scorecard)
--  DESIGNER 2 EXTRACT (Group 2: Plan, Execute & Monitor)
--  Scope: framework monitoring rules (status bands, review cadence, form templates
--  and columns), periods and teams, scorecards and cascading, performance agreements,
--  action plans and actuals, progress reports, stakeholder groups, reviews, monthly
--  results, and performance feedback.
--
--  ARRANGED BY PMS SIDEBAR NAVIGATION (36 tables across 4 sidebar groups / 12 pages)
--    14.0  Lookup values registry (full reference, 149 lookup types)
--    1     PLANNING & CASCADING (12 tables)
--            1.1  Performance Periods (/pms/periods) ................... 1 table  [14.5]
--            1.2  Scorecards (/pms/scorecards) ........................ 10 tables [14.5]
--            1.3  Performance Agreements (/pms/agreements) ............. 1 table  [14.5]
--    2     EXECUTION & REPORTING (8 tables)
--            2.1  Action Plans (/pms/action-plans) ..................... 3 tables [14.6]
--            2.2  Measure Actuals (/pms/measure-actuals) ............... 2 tables [14.6]
--            2.3  Progress Reports (/pms/progress-reports) ............. 3 tables [14.6]
--    3     MONITORING & REVIEW (7 tables)
--            3.1  Performance Reviews (/pms/reviews) ................... 4 tables [14.7]
--            3.2  Monthly Results (/pms/monthly-results) ............... 1 table  [14.7]
--            3.3  Performance Feedback (/pms/feedback) ................. 2 tables [14.7]
--    4     MONITORING SETUP & GROUPS (9 tables)
--            4.1  Performance Teams (/pms/teams) ....................... 2 tables [14.5]
--            4.2  Stakeholder Groups (/pms/stakeholder-groups) ......... 2 tables [14.7]
--            4.3  Monitoring Setup (/pms/monitoring-setup) ............. 5 tables [14.1 (4) + 14.5 (1)]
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
--    36 tables: 10 [DIST] + 25 [LINE] + 1 [REF] (extracted from hr_pms-v9.sql: 116 tables total; 149 lookup types kept in 14.0 for reference).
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

#1 PLANNING & CASCADING

	-- One scorecard shape serves every subject: the organisation, a unit, a board, a team, a programme and
	-- an employee. A scorecard places objectives and measures for one subject in one period; cascading links
	-- each row to the row above it, and the agreement is the signed commitment to the plan.

	##1.1 Performance Periods -- /pms/periods (hr_pms-v9.sql 14.5 · 1 table)

	### PerformancePeriod [DIST] -- a planning and evaluation window: the budget year and its halves or quarters
		- id
		- uuid
		- code                             -- unique per entity (PP-2018EC, PP-2018EC-H1)
		- name                             -- jsonb
		- tenant_id
		- entity_id
		- performance_framework_id         -- FK PerformanceFramework -- rulebook version in force at period_start
		- parent_id                        -- FK self nullable -- the year above a half year or a quarter
		- strategic_plan_id                -- FK StrategicPlan nullable -- required only for a strategic period
		- period_type_lookup_value_id      -- FK LookupValue (PERFORMANCE_PERIOD_TYPE)
		- period_state_lookup_value_id     -- FK LookupValue (PERFORMANCE_PERIOD_STATE)
		- results_announced_at             -- timestamp nullable -- when the results were officially announced
		- period_start                     -- date -- first day of the window
		- period_end                       -- date -- last day of the window
		- planning_due_date                -- date nullable -- scorecards must be approved by this date
		- plan_lock_date                   -- date nullable -- after it, no objective or measure is added or re-weighted
		- agreement_due_date               -- date nullable -- default: period_start + framework.agreement_due_days
		- evaluation_start_date            -- date nullable -- when the evaluation forms open
		- evaluation_due_date              -- date nullable -- default: period_end + framework.evaluation_due_days
		- user_id
		- state
		-- UNIQUE (entity_id, code)
		-- a half year or a quarter carries its parent year's framework version
		-- a strategic period has the dates of its strategic plan
		-- a period is an evaluation window when its type = PerformanceFramework.evaluation_period_type
		> examples:
			| id | code         | entity | framework     | parent | type      | period_state | start      | end        |
			| -- | ------------ | ------ | ------------- | ------ | --------- | ------------ | ---------- | ---------- |
			| 1  | PP-2018EC    | 20     | FTB_404       | --     | annual    | in_progress  | 2026-07-08 | 2027-07-07 |
			| 2  | PP-2018EC-H1 | 20     | FTB_404       | 1      | half_year | in_progress  | 2026-07-08 | 2027-01-07 |
			| 3  | PP-2018EC-H2 | 20     | FTB_404       | 1      | half_year | draft        | 2027-01-08 | 2027-07-07 |
			| 4  | PP-FY2027    | 3      | CORPORATE_BSC | --     | annual    | in_progress  | 2026-07-08 | 2027-07-07 |
			| 5  | PP-2026      | 30     | RBM_LOGFRAME  | --     | annual    | in_progress  | 2026-01-01 | 2026-12-31 |

	##1.2 Scorecards -- /pms/scorecards (hr_pms-v9.sql 14.5 · 10 tables)

	### Scorecard [DIST] -- a results-based plan of one subject for one period; approval through core Workflow
		- id
		- uuid
		- code                             -- from DocumentSequence (SC-2018EC-0042)
		- name                             -- jsonb nullable
		- tenant_id
		- entity_id                        -- FK Entity -- owner; on an entity-level scorecard also the subject
		- performance_period_id            -- FK PerformancePeriod -- the window planned
		- scorecard_level_id               -- FK ScorecardLevel -- decides which one subject column is filled
		- strategic_plan_id                -- FK StrategicPlan nullable -- the plan the scorecard is drawn from
		- parent_id                        -- FK self nullable -- the scorecard directly above
		- organization_unit_id             -- FK OrganizationUnit nullable -- subject unit, or where the person works
		- committee_id                     -- XFK Committee nullable -- subject: a board or governance body
		- performance_team_id              -- FK PerformanceTeam nullable -- subject: a team
		- strategic_initiative_id          -- FK StrategicInitiative nullable -- subject: a programme or project
		- strategic_theme_id               -- FK StrategicTheme nullable -- subject: a theme tracked end to end
		- employee_id                      -- XFK Employee nullable -- subject: an employee
		- job_position_id                  -- FK JobPosition nullable -- the employee's seat when the plan was made
		- supervisor_employee_id           -- XFK Employee nullable -- the head who agrees the plan and evaluates it
		- evaluation_scheme_id             -- FK EvaluationScheme nullable -- recipe it is judged by; fixed at agreement
		- scorecard_state_lookup_value_id  -- FK LookupValue (SCORECARD_STATE)
		- version                          -- integer -- 1 = original; each revision adds 1
		- revised_from_id                  -- FK self nullable -- the earlier version, after a mid-period change
		- revision_reason                  -- jsonb nullable -- why the plan was revised
		- performance_form_template_id     -- FK PerformanceFormTemplate nullable -- template it was printed on
		- plan_adequacy_lookup_value_id    -- FK LookupValue (PLAN_ADEQUACY) -- job and capacity check verdict
		- adequacy_note                    -- jsonb nullable -- required when sub_standard or over_capacity
		- adequacy_checked_at              -- timestamp nullable -- when the check ran (job description then in force)
		- adequacy_checked_by_employee_id  -- XFK Employee nullable -- who ran it; normally the immediate supervisor
		- monitoring_modality              -- jsonb nullable -- how the plan will be followed up, and from which data
		- locked_at                        -- timestamp nullable -- when locked; then only a revision changes it
		- locked_by_employee_id            -- XFK Employee nullable -- who locked it
		- workflow_id                      -- XFK Workflow nullable -- the approval instance
		- reviewed_by_employee_id          -- XFK Employee nullable -- who reviewed it before approval (state reviewed)
		- reviewed_at                      -- timestamp nullable -- when it was reviewed
		- returned_reason                  -- jsonb nullable -- required when a reviewer returns the plan to draft
		- approved_by_employee_id          -- XFK Employee nullable -- who approved it
		- approved_at                      -- timestamp nullable -- when it was approved
		- user_id
		- state
		-- UNIQUE (performance_period_id, scorecard_level_id, organization_unit_id, committee_id, performance_team_id,
		--       strategic_initiative_id, strategic_theme_id, employee_id, version) NULLS NOT DISTINCT
		-- the subject column named by ScorecardLevel.subject is NOT NULL and the other subject columns are NULL
		-- an entity-level scorecard has all subject columns NULL
		-- organization_unit_id is exempt: on a person's or a team's scorecard it records where the subject works
		-- an executor plan is accepted only after the adequacy check against the job description
		-- a mid-period change (transfer, restructure, wrong target) creates version n+1 and closes the old row
		-- a returned plan is re-submitted as a new version, never edited in place
		> examples:
			| id | code           | period       | level        | parent | unit | employee | supervisor | card_state  |
			| -- | -------------- | ------------ | ------------ | ------ | ---- | -------- | ---------- | ----------- |
			| 1  | SC-2018EC-0001 | PP-2018EC    | ORGANISATION | --     | --   | --       | --         | in_progress |
			| 2  | SC-2018EC-0002 | PP-2018EC    | WORK_PROCESS | 1      | 51   | --       | 201        | in_progress |
			| 3  | SC-2018EC-0042 | PP-2018EC-H1 | INDIVIDUAL   | 2      | 51   | 204      | 202        | in_progress |
			| 4  | SC-FY27-0107   | PP-FY2027    | INDIVIDUAL   | 12     | 6    | 22       | 44         | agreed      |
			| 5  | SC-2026-0003   | PP-2026      | PROGRAMME    | 15     | --   | --       | 301        | in_progress |

	### ScorecardPerspective [LINE] -- a perspective on a scorecard, with its weight
		- id
		- uuid
		- tenant_id
		- entity_id
		- scorecard_id                     -- FK Scorecard -- the scorecard
		- perspective_id                   -- FK Perspective -- the perspective
		- weight_percent                   -- numeric(5,2) nullable -- read-only when ScorecardLevel.perspectives_locked
		- order                            -- integer -- display order
		- state
		-- UNIQUE (scorecard_id, perspective_id)
		-- rows exist only when PerformanceFramework.uses_perspectives
		-- a personal scorecard may weight the perspectives by the employee's area of influence
		> examples:
			| id | scorecard_id | perspective      | weight | order |
			| -- | ------------ | ---------------- | ------ | ----- |
			| 1  | 3            | CUSTOMER         | 25.00  | 1     |
			| 2  | 3            | FINANCE          | 10.00  | 2     |
			| 3  | 3            | INTERNAL_PROCESS | 40.00  | 3     |
			| 4  | 3            | LEARNING_GROWTH  | 25.00  | 4     |
			| 5  | 4            | FINANCE          | 25.00  | 1     |

	### ScorecardObjective [LINE] -- an objective or goal on a scorecard
		- id
		- uuid
		- tenant_id
		- entity_id
		- scorecard_id                     -- FK Scorecard -- the scorecard
		- scorecard_perspective_id         -- FK ScorecardPerspective nullable -- the perspective it sits under
		- parent_id                        -- FK self nullable -- objective above it on this scorecard; NULL = top tier
		- objective_level_id               -- FK ObjectiveLevel nullable -- names the tier; depth = parent's depth + 1
		- strategic_objective_id           -- FK StrategicObjective nullable -- top card and identical cascades only
		- code                             -- text nullable -- display code (C1.2)
		- name                             -- jsonb
		- statement                        -- jsonb nullable -- what the goal means and how it is measured
		- weight_percent                   -- numeric(5,2) nullable -- local share, or points of the total (weight_mode)
		- absolute_weight_percent          -- numeric(7,4) nullable -- share of the whole scorecard, stored at approval
		- rollup_method_lookup_value_id    -- FK LookupValue (ROLLUP_METHOD) nullable -- default for its upward links
		- realignment_required             -- bool -- a plan item above changed; re-check this row before use
		- realignment_note                 -- jsonb nullable -- what changed above and what the owner must do
		- origin_lookup_value_id           -- FK LookupValue (SCORECARD_OBJECTIVE_ORIGIN)
		- assigned_by_employee_id          -- XFK Employee nullable -- who gave an unplanned assignment
		- committee_id                     -- XFK Committee nullable -- the committee whose work it is
		- origin_approved_by_employee_id   -- XFK Employee nullable -- chair or official who approved its weight
		- origin_approved_at               -- timestamp nullable -- when approved; without it the row is excluded
		- is_mandatory                     -- bool -- pushed to every scorecard of the level; cannot be removed
		- evaluation_scheme_component_id   -- FK EvaluationSchemeComponent nullable -- slice it counts in; NULL = rules
		- order                            -- integer -- display order
		- state
		-- rollup_method NULL = inherited from the strategic objective's cascade type
		-- on a committee_work row the committee rates its members and sends the result to their unit
		-- a tier the framework lists cannot be skipped
		-- an unplanned_assignment or committee_work row counts only once origin_approved_at is set
		-- origins unplanned_assignment, committee_work and extra_achievement answer to no plan objective:
		-- they are exempt from ObjectiveLevel.requires_assignment and from the tier-depth rule
		> examples:
			| id | card | perspective      | code  | name (en)                         | weight | origin         |
			| -- | ---- | ---------------- | ----- | --------------------------------- | ------ | -------------- |
			| 1  | 1    | CUSTOMER         | C1    | Increase customer satisfaction    | 15.00  | planned        |
			| 2  | 2    | INTERNAL_PROCESS | IP1   | Shorten licence processing time   | 20.00  | planned        |
			| 3  | 3    | INTERNAL_PROCESS | IP1.4 | New-licence files within standard | 24.00  | planned        |
			| 4  | 3    | INTERNAL_PROCESS | IP9   | Serve on the tender committee     | 6.00   | committee_work |
			| 5  | 4    | FINANCE          | F2    | Close monthly books by day 5      | 13.75  | planned        |

	### ScorecardObjectiveLink [LINE] -- a child-to-parent objective alignment: the cascade matrix, many-to-many
		- id
		- uuid
		- tenant_id
		- entity_id
		- scorecard_objective_id           -- FK ScorecardObjective -- the child objective, owner of this row
		- parent_scorecard_objective_id    -- FK ScorecardObjective -- objective on the scorecard directly above
		- alignment_lookup_value_id        -- FK LookupValue (SCORECARD_ALIGNMENT)
		- contribution_percent             -- numeric(5,2) nullable -- contributory only: share of the parent target
		- rollup_method_lookup_value_id    -- FK LookupValue (ROLLUP_METHOD) nullable -- how this child feeds the parent
		- note                             -- jsonb nullable -- free remark
		- state
		-- UNIQUE (scorecard_objective_id, parent_scorecard_objective_id)
		-- a local objective (unit-specific, with no parent) has no row here
		-- coverage check: every parent objective has at least one child on the level below
		> examples:
			| id | child_objective | parent_objective | alignment    | contribution_% |
			| -- | --------------- | ---------------- | ------------ | -------------- |
			| 1  | 2               | 1                | influencing  | --             |
			| 2  | 3               | 2                | contributory | 25.00          |
			| 3  | 8               | 2                | contributory | 25.00          |
			| 4  | 5               | 21               | influencing  | --             |
			| 5  | 12              | 1                | identical    | --             |

	### ScorecardMeasure [LINE] -- a measurement row under a scorecard objective: weight, baseline and target
		- id
		- uuid
		- tenant_id
		- entity_id
		- scorecard_objective_id           -- FK ScorecardObjective -- the objective
		- measure_id                       -- FK Measure nullable -- dictionary measure; NULL = ad-hoc row
		- name                             -- jsonb nullable -- ad-hoc or component row: what is measured (Files closed)
		- description                      -- jsonb nullable -- ad-hoc or component row: what is counted and how
		- dimension_lookup_value_id        -- FK LookupValue (MEASURE_DIMENSION) nullable -- UOM (ad-hoc and components)
		- unit_lookup_value_id             -- FK LookupValue (MEASURE_UNIT) nullable -- ad-hoc only; else Measure.unit
		- polarity_lookup_value_id         -- FK LookupValue (MEASURE_POLARITY) nullable -- ad-hoc only; else Measure's
		- scoring_method_lookup_value_id   -- FK LookupValue (MEASURE_SCORING_METHOD) nullable -- achievement -> score
		- rating_scale_id                  -- FK RatingScale nullable -- required on qualitative ad-hoc rows
		- score_cap_percent                -- numeric(6,2) nullable -- ad-hoc ceiling; required for capped_linear
		- frequency_lookup_value_id        -- FK LookupValue (MEASURE_FREQUENCY) nullable -- how often a reading is due
		- aggregation_lookup_value_id      -- FK LookupValue (MEASURE_AGGREGATION) nullable -- how readings roll up
		- currency_id                      -- XFK Currency nullable -- ad-hoc rows whose unit is a currency
		- parent_scorecard_measure_id      -- FK ScorecardMeasure nullable -- placement on the card above it came from
		- component_of_id                  -- FK self nullable -- the composite row this component belongs to
		- weight_percent                   -- numeric(5,2) nullable -- top row: share in objective, or points of total
		- baseline_value                   -- numeric(18,4) nullable -- the starting point
		- target_operator_lookup_value_id  -- FK LookupValue (TARGET_OPERATOR) nullable -- NULL = from the polarity
		- target_value                     -- numeric(18,4) nullable -- target for the whole scorecard period
		- target_value_max                 -- numeric(18,4) nullable -- upper target when the operator is between
		- threshold_value                  -- numeric(18,4) nullable -- minimum acceptable; below it a tiered row gets 0
		- stretch_value                    -- numeric(18,4) nullable -- best-in-class level
		- target_text                      -- jsonb nullable -- non-numeric target ("Policy approved by the Council")
		- tolerance_value                  -- numeric(18,4) nullable -- tolerance for exact_target or range_tolerance
		- tolerance_percent                -- numeric(7,2) nullable -- the same tolerance as a share of the target
		- range_min                        -- numeric(18,4) nullable -- lower bound of the acceptable band
		- range_max                        -- numeric(18,4) nullable -- upper bound of that band
		- score_floor_percent              -- numeric(6,2) nullable -- achievement floor for this placement
		- absolute_weight_percent          -- numeric(7,4) nullable -- share of the whole scorecard
		- rollup_relation_lookup_value_id  -- FK LookupValue (MEASURE_ROLLUP_RELATION) nullable -- how it relates upward
		- excluded_from_rollup             -- bool -- scored here only, never added upward; always true when supporting
		- requires_evidence                -- bool -- overrides the Measure's: may add proof, never drop it
		- data_source                      -- jsonb nullable -- overrides Measure.data_source for this unit
		- remark                           -- jsonb nullable -- the remark column of the plan form
		- is_bonus                         -- bool -- extra indicator: weight outside the total, score added on top
		- order                            -- integer -- display order
		- state
		-- UNIQUE (scorecard_objective_id, component_of_id, measure_id) NULLS NOT DISTINCT
		--       WHERE measure_id IS NOT NULL; UNIQUE (component_of_id, dimension_lookup_value_id) WHERE both NOT NULL
		-- CHECK (database): tolerance_value and tolerance_percent are not both set
		-- CHECK (database): measure_id IS NOT NULL OR name IS NOT NULL
		-- an ad-hoc leaf needs unit, polarity, frequency, aggregation and scoring method
		-- a component may leave those NULL: it inherits its composite's
		-- scoring method default: PerformanceFramework.default_scoring_method; a frequency override may only be coarser
		-- tolerance, range and floor NULL = the Measure's values (the floor: else the framework's)
		-- component_of_id points at a row of the same objective whose own component_of_id IS NULL: one level only
		-- a composite has 2 or more components, no baseline or targets, and no target or actual rows of its own
		-- results are not stored here: they belong to the evaluation that produced them (ScorecardEvaluationMeasure)
		> examples:
			| id | objective | measure | weight | baseline | target_value | threshold | stretch |
			| -- | --------- | ------- | ------ | -------- | ------------ | --------- | ------- |
			| 1  | 1         | C01     | 15.00  | 62.0000  | 70.0000      | --        | --      |
			| 2  | 2         | IP01    | 14.00  | 9.0000   | 5.0000       | --        | --      |
			| 3  | 3         | IP01    | 14.40  | 9.0000   | 5.0000       | --        | --      |
			| 4  | 3         | IP05    | 9.60   | 0.0000   | 320.0000     | --        | --      |
			| 5  | 5         | F09     | 13.75  | 9.0000   | 5.0000       | 7.0000    | 4.0000  |

	### ScorecardMeasureRollupSource [LINE] -- a child placement whose figure went into a parent placement, per bucket
		- id
		- uuid
		- tenant_id
		- entity_id
		- parent_scorecard_measure_id      -- FK ScorecardMeasure -- the placement rolled up to
		- source_scorecard_measure_id      -- FK ScorecardMeasure -- the child placement the figure came from
		- bucket_lookup_value_id           -- FK LookupValue (TARGET_BUCKET) -- the window rolled up
		- bucket_start                     -- date -- first day of the bucket
		- rollup_method_lookup_value_id    -- FK LookupValue (ROLLUP_METHOD) -- the method applied (snapshot)
		- contribution_percent             -- numeric(5,2) nullable -- agreed credit share; a parent bucket sums to 100
		- source_value                     -- numeric(18,4) nullable -- the child's figure as taken, frozen
		- contributed_value                -- numeric(18,4) nullable -- what it added after method and share
		- computed_at                      -- timestamp nullable -- when the roll-up ran
		- state
		-- UNIQUE (parent_scorecard_measure_id, source_scorecard_measure_id, bucket_lookup_value_id, bucket_start)
		-- this key is the no-double-counting rule: one source enters one parent bucket exactly once
		-- no row is written for a source with excluded_from_rollup true or a supporting relation
		-- a parent that measures the indicator directly takes no sources for it
		> examples:
			| id | parent   | source      | bucket    | bucket_start | method  | share_% | source_value | contributed |
			| -- | -------- | ----------- | --------- | ------------ | ------- | ------- | ------------ | ----------- |
			| 1  | 41 (Org) | 61 (Dept A) | half_year | 2026-07-08   | sum     | 100.00  | 12.0000      | 12.0000     |
			| 2  | 41 (Org) | 62 (Dept B) | half_year | 2026-07-08   | sum     | 100.00  | 9.0000       | 9.0000      |
			| 3  | 41 (Org) | 63 (joint)  | half_year | 2026-07-08   | sum     | 50.00   | 4.0000       | 2.0000      |
			| 4  | 14 (Org) | 71 (OU 51)  | half_year | 2026-07-08   | average | 100.00  | 78.0000      | --          |
			| 5  | 14 (Org) | 72 (OU 52)  | half_year | 2026-07-08   | average | 100.00  | 82.0000      | --          |

	### ScorecardMeasureStandard [LINE] -- one standard level of a placed measure: the value range that earns it
		- id
		- uuid
		- tenant_id
		- entity_id
		- scorecard_measure_id             -- FK ScorecardMeasure nullable -- the leaf placement; never a composite
		- scorecard_activity_id            -- FK ScorecardActivity nullable  [FOLLOW-UP MIGRATION] -- activity graded
		- rating_scale_point_id            -- FK RatingScalePoint -- the level earned, on an achievement_level scale
		- min_value                        -- numeric(18,4) nullable -- inclusive lower bound; NULL = open below
		- max_value                        -- numeric(18,4) nullable -- inclusive upper bound; NULL = open above
		- standard_text                    -- jsonb nullable -- non-numeric standard: 'policy approved'
		- order                            -- integer -- 1 = best, matching the rating scale's order
		- state
		-- UNIQUE (scorecard_measure_id, scorecard_activity_id, rating_scale_point_id) NULLS NOT DISTINCT
		-- CHECK (database): exactly one of scorecard_measure_id / scorecard_activity_id is NOT NULL
		-- rows exist only when PerformanceFramework.uses_measure_standards and the scoring method is banded_level
		-- ranges of one placement never overlap; the range holding the actual gives the evaluation's level point
		> examples:
			| id | scorecard_measure         | level | min_value | max_value | standard_text (en)  | order |
			| -- | ------------------------- | ----- | --------- | --------- | ------------------- | ----- |
			| 1  | 14 (justified complaints) | 4     | 0.0000    | 0.0000    | --                  | 1     |
			| 2  | 14 (justified complaints) | 3     | 1.0000    | 4.0000    | --                  | 2     |
			| 3  | 14 (justified complaints) | 2     | 5.0000    | 9.0000    | --                  | 3     |
			| 4  | 14 (justified complaints) | 1     | 10.0000   | --        | --                  | 4     |
			| 5  | 22 (service charter)      | 4     | --        | --        | approved and in use | 1     |

	### ScorecardMeasureTarget [LINE] -- a time-phased target of a placed measure: per quarter, month, week or day
		- id
		- uuid
		- tenant_id
		- entity_id
		- scorecard_measure_id             -- FK ScorecardMeasure -- the placement
		- bucket_lookup_value_id           -- FK LookupValue (TARGET_BUCKET) -- not finer than the reading frequency
		- bucket_start                     -- date -- first day of the bucket
		- bucket_end                       -- date -- last day of the bucket
		- target_operator_lookup_value_id  -- FK LookupValue (TARGET_OPERATOR) nullable -- NULL = placement's operator
		- target_value                     -- numeric(18,4) -- target for the bucket
		- is_cumulative                    -- bool -- true: running total (10 / 20 / 35 / 50); false: per bucket
		- state
		-- UNIQUE (scorecard_measure_id, bucket_lookup_value_id, bucket_start)
		-- a bucket is no finer than the placement's reading frequency and no longer than the scorecard period
		> examples:
			| id | scorecard_measure_id | bucket  | bucket_start | bucket_end | target_value | is_cumulative |
			| -- | -------------------- | ------- | ------------ | ---------- | ------------ | ------------- |
			| 1  | 4                    | quarter | 2026-07-08   | 2026-10-10 | 150.0000     | false         |
			| 2  | 4                    | quarter | 2026-10-11   | 2027-01-07 | 170.0000     | false         |
			| 3  | 4                    | month   | 2026-07-08   | 2026-08-06 | 45.0000      | false         |
			| 4  | 4                    | month   | 2026-08-07   | 2026-09-05 | 50.0000      | false         |
			| 5  | 2                    | quarter | 2026-07-08   | 2026-10-10 | 8.0000       | false         |

	### ScorecardMeasureAssignment [LINE] -- one cell of the "who is responsible for which indicator" matrix
		- id
		- uuid
		- tenant_id
		- entity_id
		- scorecard_measure_id             -- FK ScorecardMeasure -- the placement
		- organization_unit_id             -- FK OrganizationUnit nullable -- a unit takes it
		- job_position_id                  -- FK JobPosition nullable -- a role takes it: every holder of the seat
		- employee_id                      -- XFK Employee nullable -- one named person takes it
		- contribution_percent             -- numeric(5,2) nullable -- share of the target when it is split
		- target_value                     -- numeric(18,4) nullable -- absolute target given to the assignee
		- assignment_state_lookup_value_id -- FK LookupValue (CASCADE_ASSIGNMENT_STATE)
		- approved_at                      -- timestamp nullable -- when the row was approved
		- note                             -- jsonb nullable -- committee remark; required when rejected
		- cascaded_scorecard_measure_id    -- FK ScorecardMeasure nullable -- child placement made from it
		- state
		-- CHECK (database): exactly one of organization_unit_id / job_position_id / employee_id is NOT NULL
		-- unit rows are proposed by StrategicPlan.cascading_committee_id and decided by StrategicPlan.committee_id
		-- a child scorecard is pre-filled only from approved rows
		-- when the placement's aggregation is sum, the approved unit rows of one placement add up to the parent
		> examples:
			| id | placement                    | unit              | position   | employee | contribution_% |
			| -- | ---------------------------- | ----------------- | ---------- | -------- | -------------- |
			| 1  | 61 (Team effort utilization) | --                | 81 (PM/SM) | --       | --             |
			| 2  | 62 (Amount of rework cost)   | --                | 81 (PM/SM) | --       | 50.00          |
			| 3  | 62 (Amount of rework cost)   | --                | 82 (BA/PO) | --       | 50.00          |
			| 4  | 41 (Total Revenue)           | 72 (COO division) | --         | --       | 100.00         |
			| 5  | 50 (Surveillance reports)    | --                | --         | 403      | --             |

	### ScorecardApproval [LINE] -- one acted approval step of a scorecard; the chain itself is core Workflow
		- id
		- uuid
		- tenant_id
		- entity_id
		- scorecard_id                     -- FK Scorecard -- the scorecard
		- workflow_step_id                 -- XFK WorkflowStep -- the workflow step acted on
		- approval_state_lookup_value_id   -- FK LookupValue (SCORECARD_APPROVAL_STATE)
		- approved_at                      -- timestamp nullable -- when the step was acted on
		- remarks                          -- jsonb nullable -- the approver's remarks
		- user_id                          -- XFK User -- the approver who acted
		- state
		-- goals cascaded to a work process are approved by the management committee: the workflow step
		-- resolves the committee holding the plan_approval mandate (PerformanceMandate);
		-- that committee is kept in StrategicPlan.committee_id
		> examples:
			| id  | scorecard_id | approval_state | approved_at      | remarks (en)                     |
			| --- | ------------ | -------------- | ---------------- | -------------------------------- |
			| 901 | 2            | approved       | 2026-07-20 08:00 | Approved by management committee |
			| 902 | 3            | approved       | 2026-07-21 09:30 | --                               |
			| 903 | 4            | approved       | 2026-08-02 10:00 | Stretch on F09 agreed            |
			| 904 | 7            | rejected       | 2026-07-22 11:10 | Below capacity: raise IP targets |
			| 905 | 8            | pending        | --               | --                               |

	##1.3 Performance Agreements -- /pms/agreements (hr_pms-v9.sql 14.5 · 1 table)

	### PerformanceAgreement [DIST] -- a signed performance contract on a scorecard for one window
		- id
		- uuid
		- code                             -- from DocumentSequence (PAG-2018EC-0042)
		- tenant_id
		- entity_id
		- scorecard_id                     -- FK Scorecard -- the plan agreed
		- performance_period_id            -- FK PerformancePeriod -- window covered; normally the scorecard's period
		- subject_employee_id              -- XFK Employee -- who commits: the employee, or the unit or programme head
		- supervisor_employee_id           -- XFK Employee -- who it is made to; the chair when committee_id is set
		- committee_id                     -- XFK Committee nullable -- the body it is made to, when it is a committee
		- agreement_state_lookup_value_id  -- FK LookupValue (PERFORMANCE_AGREEMENT_STATE)
		- due_date                         -- date -- copied from PerformancePeriod.agreement_due_date
		- subject_signed_at                -- timestamp nullable -- when the subject signed
		- declined_at                      -- timestamp nullable -- when the subject refused the plan as offered
		- decline_reason                   -- jsonb nullable -- required when declined: what is not accepted and why
		- supervisor_signed_at             -- timestamp nullable -- when the supervisor signed
		- support_commitments              -- jsonb nullable -- what the supervisor will provide: resources, training
		- implementation_approach          -- jsonb nullable -- how the subject will carry out the plan
		- version                          -- integer -- 1 = original; each replacement adds 1
		- performance_form_template_id     -- FK PerformanceFormTemplate nullable -- template it was signed on
		- amended_from_id                  -- FK self nullable -- the agreement this one replaces
		- user_id
		- state
		-- the window is shorter than the scorecard's when ScorecardLevel.agreement_period_type says so
		-- a re-signature after a scorecard revision, or a new offer after a decline, is a new row (amended_from_id)
		-- the signed copy is a DocumentAttachment of the agreement ('HR:PerformanceAgreement')
		> examples:
			| id | code            | card | subject | supervisor | agreement_state     | due_date   | subject_signed   |
			| -- | --------------- | ---- | ------- | ---------- | ------------------- | ---------- | ---------------- |
			| 1  | PAG-2018EC-0002 | 2    | 202     | 201        | signed              | 2026-07-22 | 2026-07-20 08:30 |
			| 2  | PAG-2018EC-0042 | 3    | 204     | 202        | signed              | 2026-07-22 | 2026-07-21 10:00 |
			| 3  | PAG-2018EC-0043 | 6    | 205     | 202        | awaiting_supervisor | 2026-07-22 | 2026-07-22 07:45 |
			| 4  | PAG-FY27-0107   | 4    | 22      | 44         | signed              | 2026-08-07 | 2026-08-02 10:10 |
			| 5  | PAG-2018EC-0044 | 7    | 206     | 202        | declined            | 2026-07-22 | --               |

#2 EXECUTION & REPORTING

	-- The plan goes down from the period target to the quarter, month, week and day.
	-- Readings and progress reports come back up the line; each sign-off decides whether a figure counts.

	##2.1 Action Plans -- /pms/action-plans (hr_pms-v9.sql 14.6 · 3 tables)

	### ScorecardActivity [LINE] -- an activity under a scorecard objective: one line of the action plan
		- id
		- uuid
		- name                             -- jsonb
		- tenant_id
		- entity_id
		- scorecard_objective_id           -- FK ScorecardObjective nullable -- the objective it serves; see CHECK below
		- activity_group_lookup_value_id   -- FK LookupValue (ACTIVITY_GROUP) -- form block it is totalled in
		- performance_improvement_plan_action_id -- FK PerformanceImprovementPlanAction nullable -- the action it scores
		- remark                           -- jsonb nullable -- the performer's note on the row at planning time
		- scorecard_measure_id             -- FK ScorecardMeasure nullable -- the measure it feeds (milestone method)
		- strategic_initiative_id          -- FK StrategicInitiative nullable -- the initiative it is a slice of
		- parent_id                        -- FK self nullable -- major activity above this one, same scorecard
		- parent_scorecard_activity_id     -- FK ScorecardActivity nullable -- cascade source on the scorecard above
		- unit_lookup_value_id             -- FK LookupValue (MEASURE_UNIT) nullable -- how the activity is counted
		- polarity_lookup_value_id         -- FK LookupValue (MEASURE_POLARITY) nullable -- whether higher is better
		- scoring_method_lookup_value_id   -- FK LookupValue (MEASURE_SCORING_METHOD) nullable -- when scored alone
		- weight_percent                   -- numeric(5,2) nullable -- the activity's weight in the action plan
		- target_value                     -- numeric(18,4) nullable -- total for the scorecard period
		- responsible_employee_id          -- XFK Employee nullable -- doer on a unit scorecard; implied on personal
		- job_position_id                  -- FK JobPosition nullable -- the role it is assigned to ("every PM/SM")
		- carried_from_activity_id         -- FK self nullable -- the earlier-period activity this row continues
		- carry_reason                     -- jsonb nullable -- why it was not finished; required when carried
		- means_of_verification            -- jsonb nullable -- evidence of completion: minutes, attendance, a survey
		- collection_criteria_set_id       -- FK EvaluationCriteriaSet nullable -- survey or checklist that proves it
		- requires_evidence                -- bool -- true = cannot be reported done without an attached document
		- is_continuous                    -- bool -- true = runs the whole period instead of having a duration
		- start_date                       -- date nullable -- planned start
		- due_date                         -- date nullable -- planned finish
		- activity_state_lookup_value_id   -- FK LookupValue (ACTIVITY_STATE)
		- order                            -- integer -- display order
		- state
		-- CHECK (app-level): activity_group objective needs scorecard_objective_id; initiative needs
		--   strategic_initiative_id; only learning_growth may set performance_improvement_plan_action_id
		-- [FOLLOW-UP MIGRATION] performance_improvement_plan_action_id: its table is created in 14.9
		-- activity_group defaults to objective
		-- setting responsible_employee_id or job_position_id on a unit activity (or cascading it to a peer-group
		--   scorecard) creates or links the row on that subject's scorecard, with parent_scorecard_activity_id set
		> examples:
			| id | objective | measure | parent | name (en)                      | weight | target   | activity_state |
			| -- | --------- | ------- | ------ | ------------------------------ | ------ | -------- | -------------- |
			| 1  | 3         | 4       | --     | Examine new-licence files      | 60.00  | 320.0000 | in_progress    |
			| 2  | 3         | 4       | 1      | Verify documents at front desk | 30.00  | 320.0000 | in_progress    |
			| 3  | 3         | 3       | --     | Clear backlog over 10 days     | 40.00  | 45.0000  | done           |
			| 4  | 5         | 5       | --     | Reconcile banks by day 3       | 50.00  | 12.0000  | in_progress    |
			| 5  | 14        | --      | --     | Train 12 WASH committees       | --     | 12.0000  | in_progress    |

	### ScorecardActivityAssignment [LINE] -- one party holding a RACI role on an action-plan activity
		- id
		- uuid
		- tenant_id
		- entity_id
		- scorecard_activity_id            -- FK ScorecardActivity -- the activity
		- role_lookup_value_id             -- FK LookupValue (ACTIVITY_ROLE) -- the RACI role this row records
		- employee_id                      -- XFK Employee nullable -- a named person holds the role
		- job_position_id                  -- FK JobPosition nullable -- a position holds it; the incumbent acts
		- organization_unit_id             -- FK OrganizationUnit nullable -- a unit holds it; its head acts
		- committee_id                     -- XFK Committee nullable -- a committee holds it (e.g. management)
		- note                             -- jsonb nullable -- what this party must do or be told
		- order                            -- integer -- display order within the role
		- state
		-- UNIQUE (scorecard_activity_id, role_lookup_value_id, employee_id, job_position_id, organization_unit_id,
		--       committee_id) NULLS NOT DISTINCT
		-- CHECK (database): exactly one of employee_id / job_position_id / organization_unit_id / committee_id
		--   is NOT NULL
		-- at most one accountable row per activity; the responsible row with the lowest order is copied into
		--   ScorecardActivity.responsible_employee_id / job_position_id
		-- informed parties get a core notification when the activity becomes done or delayed; consulted parties
		--   when it moves to in_progress
		> examples:
			| id | activity | role        | employee | position | unit | committee | note (en)                  |
			| -- | -------- | ----------- | -------- | -------- | ---- | --------- | -------------------------- |
			| 1  | 1        | responsible | 204      | --       | --   | --        | --                         |
			| 2  | 1        | accountable | 202      | --       | --   | --        | signs the weekly count     |
			| 3  | 1        | consulted   | --       | --       | 53   | --        | confirms the new checklist |
			| 4  | 1        | informed    | --       | --       | 52   | --        | told of refused licences   |
			| 5  | 4        | accountable | --       | --       | --   | 6         | Group executive committee  |

	### ScorecardActivityTarget [LINE] -- one time bucket of an activity: target, actual, %, problem and solution
		- id
		- uuid
		- tenant_id
		- entity_id
		- scorecard_activity_id            -- FK ScorecardActivity -- the activity
		- bucket_lookup_value_id           -- FK LookupValue (TARGET_BUCKET) -- no finer than framework tracking_depth
		- bucket_start                     -- date -- first day of the bucket
		- bucket_end                       -- date -- last day of the bucket
		- target_value                     -- numeric(18,4) nullable -- target for the bucket
		- actual_value                     -- numeric(18,4) nullable -- what was done
		- achievement_percent              -- numeric(7,2) nullable -- snapshot taken when the bucket is reported
		- problems                         -- jsonb nullable -- problems met
		- solutions                        -- jsonb nullable -- solutions taken
		- reported_at                      -- timestamp nullable -- when it was reported
		- reported_by_employee_id          -- XFK Employee nullable -- who reported it
		- progress_report_id               -- FK ProgressReport nullable -- the report it came in; its approval decides
		- locked_at                        -- timestamp nullable -- the bucket is final and closed to keying
		- locked_by_employee_id            -- XFK Employee nullable -- who locked it, often the weekly review leader
		- correction_reason                -- jsonb nullable -- why a locked figure changed; required to edit it
		- corrected_by_employee_id         -- XFK Employee nullable -- who made the change
		- correction_approved_by_employee_id -- XFK Employee nullable -- who authorised it; required after close
		- corrected_at                     -- timestamp nullable -- when the change was made
		- state
		-- UNIQUE (scorecard_activity_id, bucket_lookup_value_id, bucket_start)
		-- coarser buckets are not stored when finer ones exist (a month = the sum of its days), unless that coarser
		--   bucket is the planning grain
		-- day buckets and week windows follow the subject's work calendar (the shift-pattern calendar when
		--   rostered, else the entity's default): one day bucket per working or half day
		-- when a unit activity has children (parent_scorecard_activity_id), its bucket actual_value = the sum of
		--   the children's: the work is keyed once, by the people doing it
		> examples:
			| id | activity | bucket  | bucket_start | bucket_end | target   | actual   | pct    | problems (en)      |
			| -- | -------- | ------- | ------------ | ---------- | -------- | -------- | ------ | ------------------ |
			| 1  | 1        | quarter | 2026-07-08   | 2026-10-10 | 150.0000 | 158.0000 | 100.00 | --                 |
			| 2  | 3        | month   | 2026-07-08   | 2026-08-06 | 45.0000  | 41.0000  | 91.11  | System down 3 days |
			| 3  | 2        | week    | 2026-08-10   | 2026-08-14 | 12.0000  | 13.0000  | 100.00 | --                 |
			| 4  | 1        | day     | 2026-08-10   | 2026-08-10 | 3.0000   | 2.0000   | 66.67  | 2 files incomplete |
			| 5  | 4        | month   | 2026-08-07   | 2026-09-05 | 1.0000   | 1.0000   | 100.00 | --                 |

	##2.2 Measure Actuals -- /pms/measure-actuals (hr_pms-v9.sql 14.6 · 2 tables)

	### ScorecardMeasureActual [LINE] -- one reading of a placed measure: value, %, problems and solutions
		- id
		- uuid
		- tenant_id
		- entity_id
		- scorecard_measure_id             -- FK ScorecardMeasure -- the placed measure
		- bucket_lookup_value_id           -- FK LookupValue (TARGET_BUCKET) -- grain: placement, else measure frequency
		- bucket_start                     -- date -- first day of the bucket
		- bucket_end                       -- date -- last day of the bucket
		- actual_value                     -- numeric(18,4) nullable -- the reading; NULL when data_state = missing
		- target_value                     -- numeric(18,4) nullable -- snapshot of the bucket target used
		- achievement_percent              -- numeric(7,2) nullable -- snapshot of actual against target
		- status_band_id                   -- FK StatusBand nullable -- traffic light at the time of reporting
		- data_state_lookup_value_id       -- FK LookupValue (ACTUAL_DATA_STATE)
		- assurance_state_lookup_value_id  -- FK LookupValue (ACTUAL_ASSURANCE_STATE) -- position in its sign-off chain
		- commentary                       -- jsonb nullable -- the owner's explanation of the result
		- problems                         -- jsonb nullable -- problems met
		- solutions                        -- jsonb nullable -- solutions taken
		- kpi_value_id                     -- XFK Report KpiValue nullable -- the Report reading copied in; unique
		- source_type                      -- text nullable -- PerformanceSurvey, ScorecardActivityTarget or by hand
		- source_id                        -- integer nullable -- id of the source row
		- entered_by_employee_id           -- XFK Employee nullable -- the data collector
		- entered_at                       -- timestamp nullable -- when it was keyed
		- progress_report_id               -- FK ProgressReport nullable -- the report it came in; its approval decides
		- locked_at                        -- timestamp nullable -- final: sign-off chain done or period closed
		- locked_by_employee_id            -- XFK Employee nullable -- who locked it
		- correction_reason                -- jsonb nullable -- why a locked reading changed; required for a correction
		- corrected_by_employee_id         -- XFK Employee nullable -- who made the change
		- correction_approved_by_employee_id -- XFK Employee nullable -- who authorised it; required after close
		- corrected_at                     -- timestamp nullable -- when the change was made
		- state
		-- UNIQUE (scorecard_measure_id, bucket_lookup_value_id, bucket_start)
		-- readings exist for leaf placements only, never on a composite measure
		-- assurance state is not_required when no MeasureAccountability role sets requires_signoff
		-- a reading fed from a Report KpiValue is copied through common/Contracts/; kpi_value_id makes the
		--   feeder idempotent
		-- the audit trail keeps the old value of a changed reading; it never edits a closed evaluation
		--   (that needs an AppraisalAppeal or a reopened ScorecardEvaluation)
		> examples:
			| id | measure | bucket    | bucket_start | actual  | target  | data_state  | kpi | source            |
			| -- | ------- | --------- | ------------ | ------- | ------- | ----------- | --- | ----------------- |
			| 1  | 3       | month     | 2026-07-08   | 6.4000  | 6.0000  | final       | --  | Manual            |
			| 2  | 3       | month     | 2026-08-07   | 5.8000  | 5.5000  | final       | --  | Manual            |
			| 3  | 1       | half_year | 2026-07-08   | --      | 66.0000 | missing     | --  | PerformanceSurvey |
			| 4  | 11      | month     | 2026-07-08   | 2710000 | 2850000 | final       | 1   | --                |
			| 5  | 11      | month     | 2026-08-07   | 2460000 | 2850000 | provisional | 2   | --                |

	### ScorecardMeasureActualApproval [LINE] -- one sign-off step on a reading, for roles with requires_signoff
		- id
		- uuid
		- tenant_id
		- entity_id
		- scorecard_measure_actual_id      -- FK ScorecardMeasureActual -- the reading being assured
		- measure_accountability_id        -- FK MeasureAccountability -- the rule this step satisfies
		- role_lookup_value_id             -- FK LookupValue (MEASURE_ROLE) -- role snapshot when the step was raised
		- acted_by_employee_id             -- XFK Employee nullable -- who signed; may differ from the configured holder
		- decision_lookup_value_id         -- FK LookupValue (MEASURE_SIGNOFF_DECISION) -- the verb the form prints
		- outcome_lookup_value_id          -- FK LookupValue (SIGNOFF_OUTCOME) -- meaning: advance, stop or send back
		- workflow_step_id                 -- XFK WorkflowStep nullable -- the core workflow step it satisfies, if any
		- note                             -- jsonb nullable -- required to return or reject
		- acted_at                         -- timestamp nullable -- when it was signed
		- order                            -- integer -- from MeasureAccountability.order; act in order
		- state
		-- UNIQUE (scorecard_measure_actual_id, measure_accountability_id)
		-- a reading becomes final only when every is_required step has outcome accepted; a returned step sends it
		--   back to the collector and resets its assurance state to pending
		-- ScorecardMeasureActual.entered_by_employee_id is who keyed the number; MeasureAccountability says who
		--   should: never mix the two
		> examples:
			| id | actual | accountability | role      | acted_by | decision  | acted_at         | order | state  |
			| -- | ------ | -------------- | --------- | -------- | --------- | ---------------- | ----- | ------ |
			| 1  | 41     | 3              | validator | 207      | validated | 2026-11-05 08:00 | 3     | active |
			| 2  | 41     | 4              | verifier  | 201      | verified  | 2026-11-08 09:30 | 4     | active |
			| 3  | 42     | 3              | validator | 207      | returned  | 2026-11-06 11:00 | 3     | active |
			| 5  | 55     | 5              | validator | 205      | validated | 2026-11-05 13:15 | 3     | active |

	##2.3 Progress Reports -- /pms/progress-reports (hr_pms-v9.sql 14.6 · 3 tables)

	### ProgressReport [DIST] -- a progress or summary report sent up the line for one window
		- id
		- uuid
		- code                             -- from DocumentSequence (PRR-2018EC-0512)
		- tenant_id
		- entity_id
		- scorecard_id                     -- FK Scorecard -- the plan reported on: a unit, a peer group or a person
		- scorecard_measure_id             -- FK ScorecardMeasure nullable -- one indicator only; NULL = the whole plan
		- bucket_lookup_value_id           -- FK LookupValue (TARGET_BUCKET) -- reporting grain; NULL = an ad-hoc report
		- period_from                      -- date -- first day the report covers
		- period_to                        -- date -- last day the report covers
		- report_text                      -- jsonb nullable -- the narrative: what was done, why, what next
		- report_state_lookup_value_id     -- FK LookupValue (PROGRESS_REPORT_STATE)
		- submitted_by_employee_id         -- XFK Employee -- the sender
		- submitted_at                     -- timestamp nullable -- when it was sent
		- workflow_id                      -- XFK Workflow nullable -- sign-off chain: closest, then general manager
		- committee_id                     -- XFK Committee nullable -- committee that must endorse it before it goes up
		- performance_form_template_id     -- FK PerformanceFormTemplate nullable -- the report template used
		- is_integrated                    -- bool -- true = consolidates lower-tier reports (ProgressReportSource rows)
		- user_id
		- state
		-- UNIQUE (scorecard_id, scorecard_measure_id, bucket_lookup_value_id, period_from) NULLS NOT DISTINCT
		--       WHERE bucket_lookup_value_id IS NOT NULL
		-- ad-hoc reports are not unique per window, and never satisfy ReviewCadenceRule.requires_progress_report
		-- a reading belongs to one report only
		-- a reading counts at evaluation when it is Kpi-fed (kpi_value_id), system-sourced (source_type
		--   PerformanceSurvey or ScorecardActivityTarget), or carried by an accepted report
		> examples:
			| id  | code            | scorecard | measure | bucket | period_from | period_to  | report_state | by  |
			| --- | --------------- | --------- | ------- | ------ | ----------- | ---------- | ------------ | --- |
			| 512 | PRR-2018EC-0512 | 3         | --      | week   | 2026-08-10  | 2026-08-14 | accepted     | 204 |
			| 513 | PRR-2018EC-0513 | 6         | --      | week   | 2026-08-10  | 2026-08-14 | rejected     | 205 |
			| 514 | PRR-2018EC-0514 | 2         | --      | month  | 2026-07-08  | 2026-08-06 | in_review    | 202 |
			| 515 | PRR-2014EC-0031 | 40        | 50      | month  | 2022-03-10  | 2022-04-08 | accepted     | 403 |
			| 516 | PRR-FY27-0044   | 4         | --      | month  | 2026-08-07  | 2026-09-05 | submitted    | 22  |
			| 517 | PRR-2018EC-0517 | 7         | --      | week   | 2026-08-10  | 2026-08-14 | accepted     | 206 |
			| 518 | PRR-2018EC-0518 | 9         | --      | month  | 2026-07-08  | 2026-08-06 | accepted     | 207 |
			| 519 | PRR-2018EC-0519 | 2         | --      | month  | 2026-08-07  | 2026-09-05 | draft        | 202 |
			| 520 | PRR-2018EC-0520 | 1         | --      | month  | 2026-07-08  | 2026-08-06 | draft        | 201 |

	### ProgressReportSource [LINE] -- a lower-tier report that an integrated report is built from
		- id
		- uuid
		- tenant_id
		- entity_id
		- progress_report_id               -- FK ProgressReport -- the integrated report (is_integrated = true)
		- source_progress_report_id        -- FK ProgressReport -- a descendant scorecard's report consolidated into it
		- note                             -- jsonb nullable -- how it was used: taken whole, summarised, figures fixed
		- state
		-- UNIQUE (progress_report_id, source_progress_report_id); no self-link
		-- the source's scorecard must be a descendant (Scorecard.parent_id chain) of the integrated report's
		--   scorecard, and the two windows must overlap
		-- every source must be accepted before the integrated report can be submitted
		> examples:
			| id | integrated report | source report   | note (en)                | state  |
			| -- | ----------------- | --------------- | ------------------------ | ------ |
			| 1  | 519 (OU 51 Aug)   | 512 (204 week)  | --                       | active |
			| 2  | 519 (OU 51 Aug)   | 513 (205 week)  | waiting for resubmission | active |
			| 3  | 519 (OU 51 Aug)   | 517 (206 week)  | --                       | active |
			| 4  | 520 (entity Jul)  | 514 (OU 51 Jul) | --                       | active |
			| 5  | 520 (entity Jul)  | 518 (OU 52 Jul) | summarised               | active |

	### ProgressReportApproval [LINE] -- one sign-off step on a progress report: verdict, note and read receipt
		- id
		- uuid
		- tenant_id
		- entity_id
		- progress_report_id               -- FK ProgressReport -- the report
		- workflow_step_id                 -- XFK WorkflowStep -- the step in the sign-off chain
		- approval_state_lookup_value_id   -- FK LookupValue (PROGRESS_APPROVAL_STATE)
		- comments                         -- jsonb nullable -- approver's note; required to reject (see below)
		- seen_at                          -- timestamp nullable -- when the approver first opened it; NULL = unread
		- approved_at                      -- timestamp nullable -- the signature: the authenticated user and the time
		- user_id
		- state
		-- user_id is the acting approver; a printed signature image is a DocumentAttachment of the signer
		-- comments is required on accepted when PerformanceFramework.report_accept_note_required is true
		> examples:
			| id   | report | step            | approval_state | comments (en)                      | approved_at      |
			| ---- | ------ | --------------- | -------------- | ---------------------------------- | ---------------- |
			| 9201 | 512    | closest manager | accepted       | Good week; keep the Friday cut-off | 2026-08-15 07:00 |
			| 9202 | 512    | general manager | accepted       | --                                 | 2026-08-15 10:30 |
			| 9203 | 513    | closest manager | rejected       | Day figures do not match files     | 2026-08-15 07:20 |
			| 9204 | 514    | closest manager | accepted       | Backlog trend is right             | 2026-08-09 08:00 |
			| 9205 | 514    | general manager | pending        | --                                 | --               |

#3 MONITORING & REVIEW

	-- Performance is followed up all the time, at every level: who met, what they saw, what they decided,
	-- and whether it got done. Feedback outside meetings and the monthly result of each person live here too.

	##3.1 Performance Reviews -- /pms/reviews (hr_pms-v9.sql 14.7 · 4 tables)

	### PerformanceReview [DIST] -- a review meeting at any level, from a daily stand-up to a quarterly review
		- id
		- uuid
		- code                             -- from DocumentSequence (PRV-2018EC-0310)
		- tenant_id
		- entity_id
		- performance_period_id            -- FK PerformancePeriod -- the window under review
		- review_level_lookup_value_id     -- FK LookupValue (REVIEW_LEVEL)
		- cadence_lookup_value_id          -- FK LookupValue (REVIEW_CADENCE) -- how often; copied from the rule if set
		- style_lookup_value_id            -- FK LookupValue (REVIEW_STYLE) nullable
		- review_state_lookup_value_id     -- FK LookupValue (REVIEW_STATE)
		- scorecard_id                     -- FK Scorecard nullable -- the scorecard on the table
		- organization_unit_id             -- FK OrganizationUnit nullable -- the unit reviewed
		- performance_team_id              -- FK PerformanceTeam nullable -- the team reviewed
		- committee_id                     -- XFK Committee nullable -- the committee that meets
		- stakeholder_group_id             -- FK StakeholderGroup nullable -- joint review with the public or customers
		- covers_from                      -- date -- first day of the reporting window discussed
		- covers_to                        -- date -- last day of that window
		- scheduled_at                     -- timestamp -- when the meeting is planned
		- held_at                          -- timestamp nullable -- when it took place
		- chair_employee_id                -- XFK Employee nullable -- the facilitator
		- review_cadence_rule_id           -- FK ReviewCadenceRule nullable -- the follow-up it meets; NULL = ad hoc
		- previous_review_id               -- FK self nullable -- the meeting whose open actions are followed up first
		- summary                          -- jsonb nullable -- what was discussed
		- strengths                        -- jsonb nullable -- competence and strengths found at the meeting
		- gaps                             -- jsonb nullable -- shortfalls found at the meeting
		- directions                       -- jsonb nullable -- direction given for the next period
		- approved_by_employee_id          -- XFK Employee nullable -- who approved the minutes
		- approved_at                      -- timestamp nullable -- when they were approved
		- user_id
		- state
		-- cadence_lookup_value_id is never edited when it was copied from the rule
		-- review_cadence_rule_id must be a rule of the framework version pinned by performance_period_id
		-- minutes and study evidence are DocumentAttachment rows ('HR:PerformanceReview'); materials go out
		--   ReviewCadenceRule.reminder_days_before days ahead through the notification engine
		> examples:
			| id  | code            | level                | cadence   | scorecard | unit | team | group | covers_from |
			| --- | --------------- | -------------------- | --------- | --------- | ---- | ---- | ----- | ----------- |
			| 310 | PRV-2018EC-0310 | team                 | weekly    | --        | 51   | 1    | --    | 2026-08-10  |
			| 311 | PRV-2018EC-0311 | organization_unit    | weekly    | 2         | 51   | --   | --    | 2026-08-10  |
			| 312 | PRV-2018EC-0340 | management_committee | quarterly | 1         | --   | --   | --    | 2026-07-08  |
			| 313 | PRV-2018EC-0341 | stakeholder          | quarterly | 1         | --   | --   | 1     | 2026-07-08  |
			| 314 | PRV-FY27-0012   | management_committee | monthly   | 12        | --   | --   | --    | 2026-08-07  |
			| 320 | PRV-2018EC-0320 | organization_unit    | monthly   | 2         | 51   | --   | --    | 2026-07-08  |
			| 321 | PRV-2018EC-0321 | organization_unit    | monthly   | 2         | 51   | --   | --    | 2026-08-07  |

	### PerformanceReviewParticipant [LINE] -- one attendee of a review; the signature block of the review sheet
		- id
		- uuid
		- tenant_id
		- entity_id
		- performance_review_id            -- FK PerformanceReview -- the meeting
		- employee_id                      -- XFK Employee nullable -- an internal attendee
		- party_id                         -- XFK Party nullable -- an external attendee (a stakeholder group member)
		- attendance_lookup_value_id       -- FK LookupValue (REVIEW_ATTENDANCE)
		- signed_at                        -- timestamp nullable -- when the attendee signed
		- state
		-- exactly one of employee_id / party_id is set
		> examples:
			| id | review | employee_id | party_id | attendance | signed_at        | state  |
			| -- | ------ | ----------- | -------- | ---------- | ---------------- | ------ |
			| 1  | 310    | 203         | --       | present    | 2026-08-14 14:00 | active |
			| 2  | 310    | 204         | --       | present    | 2026-08-14 14:00 | active |
			| 3  | 310    | 205         | --       | excused    | --               | active |
			| 4  | 310    | 206         | --       | present    | 2026-08-14 14:01 | active |
			| 5  | 313    | --          | 9101     | present    | --               | active |

	### PerformanceReviewEmployee [LINE] -- one employee discussed in a team or unit review
		- id
		- uuid
		- tenant_id
		- entity_id
		- performance_review_id            -- FK PerformanceReview -- the meeting
		- employee_id                      -- XFK Employee -- the person
		- scorecard_id                     -- FK Scorecard nullable -- the person's scorecard; plan vs actual source
		- progress_report_id               -- FK ProgressReport nullable -- the weekly report the counts were taken from
		- planned_task_count               -- integer nullable -- snapshot of the window's activity buckets
		- completed_task_count             -- integer nullable -- completed tasks
		- planned_summary                  -- jsonb nullable -- what was planned, where figures are not enough
		- accomplished_summary             -- jsonb nullable -- what was done
		- strengths                        -- jsonb nullable -- strengths noted
		- gaps                             -- jsonb nullable -- shortfalls noted
		- team_comment                     -- jsonb nullable -- the peer group's view (PerformanceFramework.team_type)
		- supervisor_comment               -- jsonb nullable -- the supervisor's view
		- period_score                     -- numeric(6,2) nullable -- window result on the framework scale, snapshot
		- state
		-- UNIQUE (performance_review_id, employee_id)
		-- planned_task_count = distinct activities with a target among the report's rows; completed_task_count =
		--   those at 100 % or more, or whose ScorecardActivity is done; both are frozen when the review is approved
		-- only a review whose cadence rule rates performance sets period_score; at most one rule per level rates,
		--   so a person has one score per window of that rule
		> examples:
			| id | review | employee | strengths (en)       | gaps (en)                 | team_comment (en)    | score |
			| -- | ------ | -------- | -------------------- | ------------------------- | -------------------- | ----- |
			| 1  | 310    | 204      | Cleared all files    | Late data entry           | Helps new colleagues | 92.00 |
			| 2  | 310    | 205      | --                   | Absent 2 days, backlog up | Needs a cover plan   | 61.00 |
			| 3  | 310    | 206      | Accurate file review | --                        | --                   | 88.00 |
			| 4  | 311    | 203      | Reports on time      | --                        | --                   | --    |
			| 5  | 311    | 204      | --                   | --                        | --                   | --    |

	### PerformanceReviewAction [LINE] -- a decision or corrective action taken at a review and checked at the next
		- id
		- uuid
		- tenant_id
		- entity_id
		- performance_review_id            -- FK PerformanceReview -- the meeting that decided it
		- scorecard_measure_id             -- FK ScorecardMeasure nullable -- the off-target measure it answers
		- employee_id                      -- XFK Employee nullable -- the person it concerns, when it is individual
		- gap_domain_lookup_value_id       -- FK LookupValue (GAP_DOMAIN) nullable
		- description                      -- jsonb -- what will be done
		- responsible_employee_id          -- XFK Employee -- who does it
		- resources_needed                 -- jsonb nullable -- what it needs
		- due_date                         -- date -- by when
		- action_state_lookup_value_id     -- FK LookupValue (REVIEW_ACTION_STATE)
		- follow_up_review_id              -- FK PerformanceReview nullable -- scheduled review that will check it
		- closed_in_review_id              -- FK PerformanceReview nullable -- the later meeting that confirmed it done
		- outcome                          -- jsonb nullable -- what came of it
		- state
		-- a review never ends without settling who does what, by when
		> examples:
			| id | review | measure | gap_domain | description (en)                | resp | due_date   | action_state |
			| -- | ------ | ------- | ---------- | ------------------------------- | ---- | ---------- | ------------ |
			| 1  | 310    | --      | resource   | Cover for absent examiner       | 203  | 2026-08-17 | done         |
			| 2  | 311    | 2       | process    | Drop 2nd signature on renewals  | 202  | 2026-09-15 | in_progress  |
			| 3  | 312    | 1       | attitude   | Customer-handling refresher     | 203  | 2026-11-30 | open         |
			| 4  | 314    | 11      | process    | Stock-out call, top 5 suppliers | 14   | 2026-09-30 | in_progress  |
			| 5  | 314    | 11      | skill      | Forecasting clinic, store heads | 7    | 2026-10-31 | open         |

	##3.2 Monthly Results -- /pms/monthly-results (hr_pms-v9.sql 14.7 · 1 table)

	### PerformanceMonthlyResult [DIST] -- one employee's running result for one month
		- id
		- uuid
		- tenant_id
		- entity_id
		- performance_period_id            -- FK PerformancePeriod -- the evaluation period the month falls in
		- employee_id                      -- XFK Employee -- the person
		- scorecard_id                     -- FK Scorecard nullable -- the person's scorecard
		- organization_unit_id             -- FK OrganizationUnit -- unit at the time; the ranking scope
		- performance_team_id              -- FK PerformanceTeam nullable -- team at the time
		- month_start                      -- date -- first day of a month of the entity's fiscal calendar
		- score                            -- numeric(6,2) nullable -- month result on the framework scale, snapshot
		- supervisor_comment               -- jsonb nullable -- the supervisor's comment on the month
		- performance_review_id            -- FK PerformanceReview nullable -- the monthly sitting that confirmed it
		- approved_by_employee_id          -- XFK Employee nullable -- who confirmed it alone; NULL when a sitting did
		- approved_at                      -- timestamp nullable -- confirmed = set here or on the linked review
		- user_id
		- state
		-- score = the average of the month's PerformanceReviewEmployee.period_score rows whose review's rule has
		--   rates_performance = true
		-- the sitting's PerformanceReviewParticipant rows that signed are its evaluators
		-- the period trend is one employee's rows ordered by month_start; the average shown is derived
		-- a confirmed row is read-only, and so are the weekly PerformanceReviewEmployee rows it averaged once
		--   their review is approved
		-- the best-performer decision is a TopPerformerSelection (14.9)
		> examples:
			| id | period       | employee | unit | month_start | score | review | approved_by | approved_at      |
			| -- | ------------ | -------- | ---- | ----------- | ----- | ------ | ----------- | ---------------- |
			| 1  | PP-2018EC-H1 | 204      | 51   | 2026-07-08  | 91.00 | 320    | --          | --               |
			| 2  | PP-2018EC-H1 | 204      | 51   | 2026-08-07  | 93.50 | 321    | --          | --               |
			| 3  | PP-2018EC-H1 | 205      | 51   | 2026-07-08  | 66.00 | 320    | --          | --               |
			| 4  | PP-2018EC-H1 | 206      | 51   | 2026-08-07  | 95.00 | 321    | --          | --               |
			| 5  | PP-FY2027    | 22       | 6    | 2026-08-07  | 88.00 | --     | 44          | 2026-09-10 09:00 |

	##3.3 Performance Feedback -- /pms/feedback (hr_pms-v9.sql 14.7 · 2 tables)

	### PerformanceFeedback [DIST] -- timely feedback or a work message outside a meeting, to one person or a group
		- id
		- uuid
		- tenant_id
		- entity_id
		- performance_period_id            -- FK PerformancePeriod -- the period it belongs to
		- audience_lookup_value_id         -- FK LookupValue (FEEDBACK_AUDIENCE) -- who it is for; expanded on send
		- to_employee_id                   -- XFK Employee nullable -- the receiver, for audience employee
		- to_performance_team_id           -- FK PerformanceTeam nullable -- the team, for audience performance_team
		- to_organization_unit_id          -- FK OrganizationUnit nullable -- audience organization_unit: all its staff
		- subject                          -- jsonb nullable -- subject line
		- from_employee_id                 -- XFK Employee -- the giver
		- feedback_type_lookup_value_id    -- FK LookupValue (FEEDBACK_TYPE)
		- scorecard_objective_id           -- FK ScorecardObjective nullable -- what it is about
		- message                          -- jsonb -- the text
		- is_private                       -- bool -- true = only giver, receiver and their supervisor see it
		- occurred_at                      -- timestamp -- when it was given
		- user_id
		- state
		-- CHECK (app-level): the target the audience names is NOT NULL and the other two are NULL;
		--   direct_reports sets all three NULL
		-- not the same as HR Recognition (public kudos with points): feedback is evidence the appraiser can open
		> examples:
			| id | audience       | to  | from | type       | message (en)                 | private | occurred_at |
			| -- | -------------- | --- | ---- | ---------- | ---------------------------- | ------- | ----------- |
			| 1  | employee       | 205 | 202  | corrective | Weekly report late twice     | true    | 2026-08-17  |
			| 2  | employee       | 204 | 202  | praise     | Backlog cleared a week early | false   | 2026-08-20  |
			| 3  | employee       | 22  | 44   | coaching   | Try a day-3 soft close       | true    | 2026-09-08  |
			| 4  | direct_reports | --  | 202  | request    | Reports due Friday 16:00     | false   | 2026-08-21  |
			| 5  | employee       | 303 | 302  | coaching   | Add photos as evidence       | true    | 2026-06-02  |

	### PerformanceFeedbackRecipient [LINE] -- one employee a feedback message reached, frozen at send time
		- id
		- uuid
		- tenant_id
		- entity_id
		- performance_feedback_id          -- FK PerformanceFeedback -- the message
		- employee_id                      -- XFK Employee -- the person who receives it
		- read_at                          -- timestamp nullable -- NULL = unread
		- state
		-- UNIQUE (performance_feedback_id, employee_id)
		-- rows are written once, when the message is sent; a later joiner of the team or unit gets no old
		--   messages. A personal message has exactly one row.
		> examples:
			| id | feedback | employee_id | read_at          | state  |
			| -- | -------- | ----------- | ---------------- | ------ |
			| 1  | 1        | 205         | 2026-08-17 07:40 | active |
			| 2  | 4        | 203         | 2026-08-21 06:10 | active |
			| 3  | 4        | 204         | --               | active |
			| 4  | 4        | 205         | 2026-08-21 08:02 | active |
			| 5  | 4        | 206         | --               | active |

#4 MONITORING SETUP & GROUPS

	##4.1 Performance Teams -- /pms/teams (hr_pms-v9.sql 14.5 · 2 tables)

	### PerformanceTeam [DIST] -- a standing peer group that plans, reviews and rates together: 1-to-5 team, squad, crew
		- id
		- uuid
		- code                             -- unique per entity (TEAM-LIC-01)
		- name                             -- jsonb
		- tenant_id
		- entity_id
		- organization_unit_id             -- FK OrganizationUnit -- the unit the team sits in
		- team_type_lookup_value_id        -- FK LookupValue (PERFORMANCE_TEAM_TYPE)
		- start_date                       -- date -- first day of the team
		- end_date                         -- date nullable -- NULL = a standing team
		- user_id
		- state
		-- a restructure that retires the team's unit must move the team to the new unit
		> examples:
			| id | code        | name (en)         | entity | unit | team_type        | start_date | end_date |
			| -- | ----------- | ----------------- | ------ | ---- | ---------------- | ---------- | -------- |
			| 1  | TEAM-LIC-01 | Licensing team 1  | 20     | 51   | change_army_1to5 | 2026-07-08 | --       |
			| 2  | TEAM-LIC-02 | Licensing team 2  | 20     | 51   | change_army_1to5 | 2026-07-08 | --       |
			| 3  | TEAM-INS-01 | Inspection team 1 | 20     | 52   | change_army_1to5 | 2026-07-08 | --       |
			| 4  | SQ-PAY      | Payroll squad     | 3      | 6    | squad            | 2026-01-01 | --       |
			| 5  | CREW-BOLE-A | Bole store crew A | 7      | 8    | shift_crew       | 2026-07-08 | --       |

	### PerformanceTeamMember [LINE] -- an employee's membership of a team over time
		- id
		- uuid
		- tenant_id
		- entity_id
		- performance_team_id              -- FK PerformanceTeam -- the team
		- employee_id                      -- XFK Employee -- the member
		- role_lookup_value_id             -- FK LookupValue (PERFORMANCE_TEAM_ROLE)
		- start_date                       -- date -- first day in the team
		- end_date                         -- date nullable -- NULL = still a member
		- state
		-- UNIQUE (performance_team_id, employee_id, start_date)
		-- an employee has one current team per team type; the service checks it
		> examples:
			| id | performance_team_id | employee_id | role   | start_date | end_date |
			| -- | ------------------- | ----------- | ------ | ---------- | -------- |
			| 1  | 1                   | 203         | leader | 2026-07-08 | --       |
			| 2  | 1                   | 204         | member | 2026-07-08 | --       |
			| 3  | 1                   | 205         | member | 2026-07-08 | --       |
			| 4  | 1                   | 206         | member | 2026-07-08 | --       |
			| 5  | 4                   | 22          | leader | 2026-01-01 | --       |

	##4.2 Stakeholder Groups -- /pms/stakeholder-groups (hr_pms-v9.sql 14.7 · 2 tables)

	### StakeholderGroup [DIST] -- an organised outside stakeholder body: citizen wing, customer forum, board, donors
		- id
		- uuid
		- code                             -- unique per entity (SHG-CW-TRADE)
		- name                             -- jsonb
		- description                      -- jsonb nullable -- its mandate and who it represents
		- tenant_id
		- entity_id
		- group_type_lookup_value_id       -- FK LookupValue (STAKEHOLDER_GROUP_TYPE)
		- stakeholder_segment_id           -- FK StakeholderSegment nullable -- segment it speaks for; NULL = none
		- start_date                       -- date -- when it started working with the organisation
		- end_date                         -- date nullable -- NULL = still active
		- user_id
		- state
		-- it takes part in planning, review and evaluation
		> examples:
			| id | code         | name (en)                  | entity_id | group_type     | start_date | end_date |
			| -- | ------------ | -------------------------- | --------- | -------------- | ---------- | -------- |
			| 1  | SHG-CW-TRADE | Trade sector citizen wing  | 20        | citizen_wing   | 2024-07-08 | --       |
			| 2  | SHG-CHAMBER  | Chamber of commerce forum  | 20        | customer_forum | 2025-01-01 | --       |
			| 3  | SHG-KEY-ACC  | Key-account customer panel | 7         | customer_forum | 2026-01-01 | --       |
			| 4  | SHG-DONORS   | WASH donor consortium      | 30        | donor_group    | 2026-01-01 | --       |
			| 5  | SHG-WASHCO   | Kebele WASH committees     | 30        | community      | 2026-02-01 | --       |

	### StakeholderGroupMember [LINE] -- an outside person or organisation sitting in a stakeholder group
		- id
		- uuid
		- tenant_id
		- entity_id
		- stakeholder_group_id             -- FK StakeholderGroup -- the group
		- party_id                         -- XFK Party -- the person or organisation; never an employee
		- represents                       -- jsonb nullable -- who they speak for: "Merkato traders' association"
		- role_lookup_value_id             -- FK LookupValue (COMMITTEE_ROLE) -- core lookup: chair, member, secretary
		- start_date                       -- date -- when they joined
		- end_date                         -- date nullable -- when they left; NULL = still a member
		- state
		> examples:
			| id | group | party_id | represents (en)              | role   | start_date | state  |
			| -- | ----- | -------- | ---------------------------- | ------ | ---------- | ------ |
			| 1  | 1     | 9101     | Merkato traders' association | chair  | 2024-07-08 | active |
			| 2  | 1     | 9102     | Women entrepreneurs' league  | member | 2024-07-08 | active |
			| 3  | 1     | 9103     | Youth federation             | member | 2025-07-08 | active |
			| 4  | 3     | 8840     | Sheger Supermarkets PLC      | member | 2026-01-01 | active |
			| 5  | 4     | 9300     | Lead donor representative    | chair  | 2026-01-01 | active |

	##4.3 Monitoring Setup -- /pms/monitoring-setup (hr_pms-v9.sql 14.1 [4 tables] & 14.5 [1 table] · 5 tables, ordered by UI tabs)

	-- Monitoring rules owned by Designer 2 (4 of 24 tables in section 14.1; the remaining 20
	-- tables belong to Designer 1 and Designer 3): status traffic-light bands, review cadence
	-- rules, and controlled form templates/columns used by scorecards and progress reports.

	### StatusBand [LINE] -- one traffic-light band: colours a measure by its achievement % during the period
		- id
		- uuid
		- performance_framework_id         -- FK PerformanceFramework -- owning framework
		- code                             -- unique per framework: GREEN, YELLOW, RED, BLUE
		- name                             -- jsonb
		- min_achievement_percent          -- numeric(7,2) -- inclusive lower bound; the next band's bound is the upper
		- colour                           -- text -- hex colour
		- triggers_alert                   -- bool -- a reading in this band notifies the measure owner
		- order                            -- integer -- display order
		- state
		-- UNIQUE (performance_framework_id, min_achievement_percent)
		-- a Measure may override the bands with its own yellow_below_percent / red_below_percent
		> examples:
			| id | framework        | code   | name (en)       | min_achievement_% | colour  | triggers_alert | state  |
			| -- | ---------------- | ------ | --------------- | ----------------- | ------- | -------------- | ------ |
			| 1  | CORPORATE_BSC    | GREEN  | On target       | 100.00            | #2E9E5B | false          | active |
			| 2  | CORPORATE_BSC    | YELLOW | Within 10 %     | 90.00             | #E8B021 | false          | active |
			| 3  | CORPORATE_BSC    | RED    | Off target      | 0.00              | #D64545 | true           | active |
			| 4  | ET_DIRECTIVE_404 | GREEN  | Medium or above | 65.00             | #2E9E5B | false          | active |
			| 5  | ET_DIRECTIVE_404 | RED    | Below medium    | 0.00              | #D64545 | true           | active |

	### ReviewCadenceRule [LINE] -- one required follow-up: who reviews which plans, how often, and if a report is due
		- id
		- uuid
		- performance_framework_id         -- FK PerformanceFramework -- owning framework
		- scorecard_level_id               -- FK ScorecardLevel nullable -- the plans followed up; NULL = every level
		- review_level_lookup_value_id     -- FK LookupValue (REVIEW_LEVEL) -- who holds the review
		- reports_to_scorecard_level_id    -- FK ScorecardLevel nullable -- the tier this rule's report goes to
		- cadence_lookup_value_id          -- FK LookupValue (REVIEW_CADENCE)
		- interval_days                    -- integer nullable -- a rhythm in days, not a calendar unit: every 15 days
		- rates_performance                -- bool -- the review scores each person and feeds evaluation
		- requires_progress_report         -- bool -- every plan of the level files a ProgressReport per window
		- due_days_after_window            -- integer nullable -- due N days after the window; NULL = by its end
		- reminder_days_before             -- integer nullable -- reminders go out N days before
		- is_mandatory                     -- bool -- a missed occurrence is flagged on the dashboard
		- order                            -- integer -- display order
		- state
		-- UNIQUE (performance_framework_id, scorecard_level_id, review_level_lookup_value_id, cadence_lookup_value_id)
		--       NULLS NOT DISTINCT
		-- CHECK (app-level): requires_progress_report is false when interval_days is set or the cadence has no
		--                    TARGET_BUCKET match (biweekly, ad_hoc)
		-- at most one rates_performance row per (performance_framework_id, scorecard_level_id); it is the only
		-- source of PerformanceReviewEmployee.period_score
		-- when a period opens, the service creates one PerformanceReview per rule, reviewing body and window
		-- daily and weekly windows follow the subject's WorkCalendar (week start, working days, holidays)
		> examples:
			| id | framework        | plans        | review_level      | cadence  | rates | report | due | remind |
			| -- | ---------------- | ------------ | ----------------- | -------- | ----- | ------ | --- | ------ |
			| 1  | ET_DIRECTIVE_404 | INDIVIDUAL   | team              | daily    | false | false  | --  | --     |
			| 2  | ET_DIRECTIVE_404 | INDIVIDUAL   | team              | weekly   | true  | true   | 1   | --     |
			| 3  | ET_DIRECTIVE_404 | WORK_PROCESS | organization_unit | weekly   | false | true   | 1   | 1      |
			| 4  | ET_DIRECTIVE_404 | WORK_PROCESS | sector            | biweekly | false | false  | 2   | 2      |
			| 5  | ET_DIRECTIVE_404 | -- (all)     | senior_head       | monthly  | false | true   | 5   | 3      |

	### PerformanceFormTemplate [REF] -- one controlled form of the rulebook, in one version: prescribed or the tenant's
		- id
		- uuid
		- performance_framework_id         -- FK PerformanceFramework nullable -- its rulebook; NULL = any framework
		- code                             -- unique per framework and version: ET404_FORM_01, ET404_FORM_14
		- name                             -- jsonb -- the form's printed title
		- directive_form_number            -- text nullable -- the form's number in the directive; NULL = own form
		- performance_directive_id         -- FK PerformanceDirective nullable -- NULL = the tenant's own form
		- purpose_lookup_value_id          -- FK LookupValue (FORM_PURPOSE) -- offers the right form at the right step
		- scorecard_level_id               -- FK ScorecardLevel nullable -- the tier it is printed at; NULL = every tier
		- subject_lookup_value_id          -- FK LookupValue (SCORECARD_SUBJECT) nullable -- NULL = every subject kind
		- version                          -- integer -- 1, 2, 3 per code; a new layout is a new version, not an edit
		- effective_from                   -- date -- first day this version may be used
		- effective_to                     -- date nullable -- NULL = current
		- orientation                      -- text nullable -- portrait or landscape, for the generated document
		- header_note                      -- jsonb nullable -- instructions printed above the table
		- footer_note                      -- jsonb nullable -- signature block and footer printed below the table
		- entity_id                        -- FK Entity nullable -- NULL = platform seed; a tenant clone has its entity
		- is_system                        -- bool -- platform-seeded row
		- status_lookup_value_id           -- FK LookupValue (LOOKUP_VALUE_STATUS)
		- user_id
		- state
		-- UNIQUE (entity_id, performance_framework_id, code, version) NULLS NOT DISTINCT
		-- a template used by any record is read-only; records keep the version they were made on through
		--   performance_form_template_id (Scorecard, ProgressReport, ScorecardEvaluation, Appraisal)
		> examples:
			| id | framework        | code          | form    | purpose     | level        | ver | from       |
			| -- | ---------------- | ------------- | ------- | ----------- | ------------ | --- | ---------- |
			| 1  | ET_DIRECTIVE_404 | ET404_FORM_01 | Form 1  | plan        | ORGANISATION | 1   | 2026-07-08 |
			| 2  | ET_DIRECTIVE_404 | ET404_FORM_04 | Form 4  | action_plan | WORK_PROCESS | 1   | 2026-07-08 |
			| 3  | ET_DIRECTIVE_404 | ET404_FORM_10 | Form 10 | plan        | INDIVIDUAL   | 1   | 2026-07-08 |
			| 4  | ET_DIRECTIVE_404 | ET404_FORM_14 | Form 14 | behaviour   | INDIVIDUAL   | 1   | 2026-07-08 |
			| 5  | ET_DIRECTIVE_404 | ET404_FORM_14 | Form 14 | behaviour   | INDIVIDUAL   | 2   | 2027-07-08 |

	### PerformanceFormColumn [LINE] -- one column or sub-column of a form template: label, field it reads, who sees it
		- id
		- uuid
		- performance_form_template_id     -- FK PerformanceFormTemplate -- the template version
		- parent_id                        -- FK self nullable -- the header column it sits under (two-row headers)
		- code                             -- stable key inside the template: PERSPECTIVE, GOAL_WEIGHT, Q1_TARGET
		- label                            -- jsonb -- the heading as printed
		- data_element                     -- text nullable -- field it reads: 'ScorecardMeasure.weight_percent'
		- value_expression                 -- jsonb nullable -- formula of a derived column (Measure.formula grammar)
		- is_custom                        -- bool -- added by the tenant; never required by the prescribed checks
		- is_required                      -- bool -- the form cannot be submitted while this column is empty
		- is_visible                       -- bool -- default visibility on the form
		- visible_scorecard_level_id       -- FK ScorecardLevel nullable -- show the column only at this tier
		- visible_role_id                  -- XFK Role nullable -- show it only to holders of this role; NULL = everyone
		- is_editable                      -- bool -- true = keyed on screen; false = read-only
		- width_percent                    -- numeric(5,2) nullable -- print width, to match the paper form
		- order                            -- integer -- left-to-right position inside its parent
		- state
		-- UNIQUE (performance_form_template_id, code)
		-- a column with children is a header: it prints a spanning cell and has no data_element
		-- print and entry layout only: every data_element points at a column that already stores the value
		> examples:
			| id | template | parent | code         | label (en)         | data_element                         |
			| -- | -------- | ------ | ------------ | ------------------ | ------------------------------------ |
			| 1  | 1        | --     | PERSPECTIVE  | Perspectives       | ScorecardPerspective.perspective_id  |
			| 2  | 1        | --     | PERSP_WEIGHT | Perspective weight | ScorecardPerspective.weight_percent  |
			| 3  | 1        | --     | ACHIEVEMENT  | Achievement        | ScorecardMeasureActual.actual_value  |
			| 4  | 1        | --     | COMPARISON   | Comparison         | -- (expression: actual - target)     |
			| 5  | 2        | 12     | Q1_TARGET    | 1st Quarter Target | ScorecardActivityTarget.target_value |

	### EvaluationSchemeScope [DIST] -- a population scored with a given scheme: managers or staff, sales or back office
		- id
		- uuid
		- tenant_id
		- entity_id
		- evaluation_scheme_id             -- FK EvaluationScheme -- a scheme of the framework version the entity runs
		- organization_unit_id             -- FK OrganizationUnit nullable -- this unit and its subtree
		- job_position_id                  -- FK JobPosition nullable -- this seat and its holders
		- position_category_lookup_value_id -- FK LookupValue (POSITION_CATEGORY) nullable -- HR lookup
		- priority                         -- integer -- tie-break between equally specific rows; lower wins
		- effective_from                   -- date -- first day the row applies
		- effective_to                     -- date nullable -- NULL = current
		- user_id
		- state
		-- CHECK (database): organization_unit_id, job_position_id or position_category_lookup_value_id is NOT NULL
		-- with no selector at all, the framework's default scheme applies (EvaluationScheme.is_default)
		-- when a scorecard is drafted, only rows whose scheme subject matches the scorecard's subject are candidates
		-- when a new framework version is issued, the row is re-pointed to the scheme with the same code
		> examples:
			| id | entity | scheme          | unit            | position        | category       | priority |
			| -- | ------ | --------------- | --------------- | --------------- | -------------- | -------- |
			| 1  | 3      | BSC_MANAGER_360 | --              | --              | management     | 10       |
			| 2  | 3      | BSC_EXECUTIVE   | --              | --              | executive      | 10       |
			| 3  | 7      | RETAIL_CREW     | 8 (East Region) | --              | non_management | 20       |
			| 4  | 3      | BSC_SUPPORT     | --              | 12 (HR Officer) | --             | 30       |
			| 5  | 20     | ET404_INSPECTOR | 52 (Inspection) | --              | --             | 40       |
