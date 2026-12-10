-- =============================================================================
--  Haleta ERP -- Human Resources (HR) Module Schema
--  Section 14 -- Performance Management System (PMS / Balanced Scorecard)
--  One engine for every kind of organisation: framework configuration, strategy,
--  measures and long-range targets, initiatives and budget, periods and scorecards,
--  action plans and actuals, monitoring and review, evaluation, outcomes, and
--  compliance, integration and migration.
--
--  SECTIONS (in migration order)
--    14.0  Lookup values registry          14.6  Action plans and actuals
--    14.1  Framework configuration         14.7  Monitoring and review
--    14.2  Strategy foundation             14.8  Evaluation
--    14.3  Measure dictionary and targets  14.9  Outcomes
--    14.4  Initiatives and budget          14.10 Compliance, interoperability, migration
--    14.5  Periods, scorecards, cascading and agreement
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
--    116 tables: 34 [DIST] + 72 [LINE] + 10 [REF]; 149 lookup types.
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


#14.1 Framework configuration

	-- The catalogues that decide what kind of performance system a tenant runs: rating scales, the
	-- framework (rulebook) and its versions, perspectives, scorecard and objective levels, review rules
	-- and bands. Everything in the later sections is data entered against these rows.

	### RatingScale [REF] -- a discrete scale used to rate something: criterion 5..1, H/M/L impact, survey 1..5
		- id
		- uuid
		- code                             -- unique business code: FIVE_POINT, HML, TEN_POINT
		- name                             -- jsonb
		- use_lookup_value_id              -- FK LookupValue (RATING_SCALE_USE) -- keeps a scale out of the wrong picker
		- entity_id                        -- FK Entity nullable -- NULL = platform seed
		- status_lookup_value_id           -- FK LookupValue (LOOKUP_VALUE_STATUS)
		- user_id
		- state
		-- the scale's top is its highest RatingScalePoint.value
		> examples:
			| id | code        | name (en)           | use               | entity_id | state  |
			| -- | ----------- | ------------------- | ----------------- | --------- | ------ |
			| 1  | FIVE_POINT  | Five-point (5 best) | criterion         | --        | active |
			| 2  | HML         | High / Medium / Low | initiative_impact | --        | active |
			| 3  | FOUR_LEVEL  | Level 4..1 (4 best) | achievement_level | --        | active |
			| 4  | AGREE_5     | Agreement 1-5       | survey            | --        | active |
			| 5  | HOTEL_STARS | Guest stars 1-5     | survey            | 7         | active |
			| 6  | FOUR_POINT  | Four-point (4 best) | criterion         | --        | active |

	### RatingScalePoint [LINE] -- one point on a scale: "5 = Very high" ... "1 = Very low"
		- id
		- uuid
		- rating_scale_id                  -- FK RatingScale -- the scale
		- name                             -- jsonb -- label as printed on the form
		- value                            -- numeric(6,2) -- the point's value: 5, 4 ... or 10, 9 ...
		- score_percent                    -- numeric(5,2) -- worth on a 0-100 basis, so scales of any length combine
		- description                      -- jsonb nullable -- behavioural anchor: "consistently exceeds ..."
		- order                            -- integer -- display order
		- state
		-- UNIQUE (rating_scale_id, value)
		> examples:
			| id | rating_scale_id | name (en) | value | score_percent | order | state  |
			| -- | --------------- | --------- | ----- | ------------- | ----- | ------ |
			| 1  | 1               | Very high | 5.00  | 100.00        | 1     | active |
			| 2  | 1               | High      | 4.00  | 80.00         | 2     | active |
			| 3  | 1               | Medium    | 3.00  | 60.00         | 3     | active |
			| 4  | 1               | Low       | 2.00  | 40.00         | 4     | active |
			| 5  | 1               | Very low  | 1.00  | 20.00         | 5     | active |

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

	### RatingLevelSet [REF] -- a named set of result bands; one framework may run several
		- id
		- uuid
		- performance_framework_id         -- FK PerformanceFramework -- owning framework version; locks with it
		- code                             -- unique per framework: ET404_STAFF, ET404_ORG
		- name                             -- jsonb
		- description                      -- jsonb nullable -- which populations the set is meant for
		- is_default                       -- bool -- used when a scheme names no set; one per framework version
		- entity_id                        -- FK Entity nullable -- NULL = platform seed; set = a tenant's clone
		- status_lookup_value_id           -- FK LookupValue (LOOKUP_VALUE_STATUS)
		- user_id
		- state
		-- UNIQUE (performance_framework_id, code)
		-- a set needs 2 or more RatingLevel rows, one with min_score 0.00, before its version leaves draft
		> examples:
			| id | framework        | code        | name (en)                           | is_default | entity_id |
			| -- | ---------------- | ----------- | ----------------------------------- | ---------- | --------- |
			| 1  | ET_DIRECTIVE_404 | ET404_STAFF | Staff, team and individual bands    | true       | --        |
			| 2  | ET_DIRECTIVE_404 | ET404_ORG   | Organisation and work-process bands | false      | --        |
			| 3  | CORPORATE_BSC    | BSC_FIVE    | Five-band corporate scale           | true       | --        |
			| 4  | CORPORATE_BSC    | BSC_SIX     | Six bands, adds Extra ordinary      | false      | --        |
			| 5  | SIMPLE_KPI       | KPI_THREE   | Three-band scale                    | true       | --        |

	### RatingLevel [LINE] -- one result band of a set ("Very high from 95"): the final label on an evaluation
		- id
		- uuid
		- rating_level_set_id              -- FK RatingLevelSet -- the owning set; the framework is reached through it
		- code                             -- unique per set: VERY_HIGH, HIGH, MEDIUM, LOW, VERY_LOW, EXTRA_ORDINARY ...
		- name                             -- jsonb
		- min_score                        -- numeric(6,2) -- inclusive lower bound on the framework's score scale
		- guide_percent                    -- numeric(5,2) nullable -- expected top share of the population; NULL = none
		- is_reward_eligible               -- bool -- the band qualifies for rewards
		- is_underperformance              -- bool -- the band starts the capacity-building and consequence counters
		- description                      -- jsonb nullable -- what the band means in words, printed under the label
		- colour                           -- text nullable -- display colour
		- order                            -- integer -- 1 = best
		- state
		-- UNIQUE (rating_level_set_id, code); UNIQUE (rating_level_set_id, min_score)
		-- the band of a score = the row with the highest min_score <= score (score rounded to 2 decimals)
		-- guide_percent is NULL on every band of a set, or sums to 100.00 across the set
		> examples:
			| id | set           | code           | name (en)          | min   | guide_% | reward | underperf | order |
			| -- | ------------- | -------------- | ------------------ | ----- | ------- | ------ | --------- | ----- |
			| 1  | 1 ET404_STAFF | VERY_HIGH      | Very high          | 95.00 | 5.00    | true   | false     | 1     |
			| 2  | 1 ET404_STAFF | HIGH           | High               | 80.00 | 15.00   | true   | false     | 2     |
			| 3  | 1 ET404_STAFF | MEDIUM         | Medium             | 65.00 | 60.00   | true   | false     | 3     |
			| 4  | 1 ET404_STAFF | LOW            | Low                | 55.00 | 15.00   | false  | true      | 4     |
			| 5  | 1 ET404_STAFF | VERY_LOW       | Very low           | 0.00  | 5.00    | false  | true      | 5     |
			| 6  | 2 ET404_ORG   | OUTSTANDING    | Outstanding        | 91.00 | --      | true   | false     | 1     |
			| 7  | 2 ET404_ORG   | ABOVE_SATISF   | Above satisfactory | 76.00 | --      | true   | false     | 2     |
			| 8  | 2 ET404_ORG   | SATISFACTORY   | Satisfactory       | 60.00 | --      | true   | false     | 3     |
			| 9  | 2 ET404_ORG   | BELOW_SATISF   | Below satisfactory | 0.00  | --      | false  | true      | 4     |
			| 10 | 4 BSC_SIX     | EXTRA_ORDINARY | Extra ordinary     | 98.00 | 2.00    | true   | false     | 1     |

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

	### AchievementBand [LINE] -- one step that turns an achievement % into a level point, like marks into grades
		- id
		- uuid
		- performance_framework_id         -- FK PerformanceFramework -- owning framework
		- rating_scale_point_id            -- FK RatingScalePoint -- the level awarded, on an achievement_level scale
		- min_achievement_percent          -- numeric(7,2) -- inclusive lower bound; the next better band's is the upper
		- state
		-- UNIQUE (performance_framework_id, rating_scale_point_id);
		--       UNIQUE (performance_framework_id, min_achievement_percent)
		-- bands change only before any scorecard of a period exists; later, a new framework version applies
		-- RatingLevel labels the final score and StatusBand colours the period; this table gives level points
		> examples:
			| id | framework            | level (rating_scale_point) | min_achievement_% | state  |
			| -- | -------------------- | -------------------------- | ----------------- | ------ |
			| 1  | DIMENSIONAL_BSC (v2) | 4                          | 85.00             | active |
			| 2  | DIMENSIONAL_BSC (v2) | 3                          | 75.00             | active |
			| 3  | DIMENSIONAL_BSC (v2) | 2                          | 65.00             | active |
			| 4  | DIMENSIONAL_BSC (v2) | 1                          | 0.00              | active |
			| 5  | DIMENSIONAL_BSC (v1) | 4                          | 84.00             | active |

	### EvaluationCriteriaSet [REF] -- a reusable weighted question set: behaviour or leadership form, or a survey
		- id
		- uuid
		- code                             -- unique business code: ET404_F14_BEHAVIOUR, BSC_EFFECTIVENESS
		- name                             -- jsonb
		- description                      -- jsonb nullable -- what the set is for
		- use_lookup_value_id              -- FK LookupValue (EVALUATION_CRITERIA_USE)
		- rating_scale_id                  -- FK RatingScale -- the scale every criterion of the set is rated on
		- performance_framework_id         -- FK PerformanceFramework nullable -- NULL = usable under any framework
		- entity_id                        -- FK Entity nullable -- NULL = platform seed; an institution may add its own
		- pass_score                       -- numeric(6,2) nullable -- score counted as positive, e.g. above 35 of 50
		- status_lookup_value_id           -- FK LookupValue (LOOKUP_VALUE_STATUS)
		- user_id
		- state
		> examples:
			| id | code                   | use                  | scale      | framework        | entity_id |
			| -- | ---------------------- | -------------------- | ---------- | ---------------- | --------- |
			| 1  | ET404_F14_BEHAVIOUR    | employee_behaviour   | FIVE_POINT | ET_DIRECTIVE_404 | --        |
			| 2  | ET404_F17_LEADERSHIP   | leadership           | FIVE_POINT | ET_DIRECTIVE_404 | --        |
			| 3  | ET404_F18_CITIZEN_WING | stakeholder          | FIVE_POINT | ET_DIRECTIVE_404 | --        |
			| 4  | BSC_EFFECTIVENESS      | system_effectiveness | AGREE_5    | --               | --        |
			| 5  | HALETA_VALUES          | employee_behaviour   | FIVE_POINT | CORPORATE_BSC    | 3         |
			| 6  | DIM_BEHAVIOUR          | employee_behaviour   | FOUR_POINT | DIMENSIONAL_BSC  | --        |

	### EvaluationCriterion [LINE] -- one weighted criterion or question inside a set
		- id
		- uuid
		- evaluation_criteria_set_id       -- FK EvaluationCriteriaSet -- the set
		- parent_id                        -- FK self nullable -- the main criterion this sub-criterion sits under
		- name                             -- jsonb -- the criterion as printed
		- description                      -- jsonb nullable -- what good looks like
		- competency_lookup_value_id       -- FK LookupValue (COMPETENCY_CATALOG) nullable -- for talent and training
		- weight_percent                   -- numeric(5,2) -- share inside the set
		- order                            -- integer -- display order
		- state
		-- only leaf criteria are rated: a main criterion of 30 % splits into sub-criteria of 15 % + 15 %
		> examples:
			| id | set | name (en)                                           | competency     | weight | order |
			| -- | --- | --------------------------------------------------- | -------------- | ------ | ----- |
			| 1  | 1   | Works guided by the institution\'s vision and values | accountability | 10.00  | 1     |
			| 2  | 1   | Performs duties without waiting for the supervisor  | accountability | 5.00   | 2     |
			| 3  | 1   | Works in team spirit with the change army           | teamwork       | 15.00  | 3     |
			| 5  | 1   | Plans and carries out own capacity-building         | adaptability   | 15.00  | 5     |
			| 10 | 1   | Free of rent-seeking attitude and practice          | integrity      | 10.00  | 10    |

	### EvaluationScheme [REF] -- a recipe: how one kind of subject is scored under one framework
		- id
		- uuid
		- performance_framework_id         -- FK PerformanceFramework -- the framework it belongs to
		- code                             -- unique per framework: ET404_EMPLOYEE, ET404_LEADER, BSC_EMPLOYEE_360
		- name                             -- jsonb
		- subject_lookup_value_id          -- FK LookupValue (EVALUATION_SUBJECT)
		- entity_id                        -- FK Entity nullable -- NULL = platform seed
		- is_default                       -- bool -- used when no EvaluationSchemeScope row matches the subject
		- requires_subject_signature       -- bool -- the person must sign the result: agree, or disagree with a reason
		- evaluation_period_type_lookup_value_id -- FK LookupValue (PERFORMANCE_PERIOD_TYPE) nullable
		- rating_level_set_id              -- FK RatingLevelSet nullable -- NULL = the framework's default band set
		- status_lookup_value_id           -- FK LookupValue (LOOKUP_VALUE_STATUS)
		- user_id
		- state
		-- evaluation_period_type: this subject's evaluation period; NULL = the framework's default
		-- a tenant may keep several schemes per subject (managers vs staff); EvaluationSchemeScope picks one
		> examples:
			| id | framework        | code              | subject           | default | period    | signs |
			| -- | ---------------- | ----------------- | ----------------- | ------- | --------- | ----- |
			| 1  | ET_DIRECTIVE_404 | ET404_INSTITUTION | organisation      | true    | half_year | --    |
			| 2  | ET_DIRECTIVE_404 | ET404_PROCESS     | organization_unit | true    | half_year | --    |
			| 3  | ET_DIRECTIVE_404 | ET404_LEADER      | unit_leader       | true    | half_year | true  |
			| 4  | ET_DIRECTIVE_404 | ET404_EMPLOYEE    | employee          | true    | half_year | true  |
			| 7  | CORPORATE_BSC    | BSC_EMPLOYEE_360  | employee          | true    | --        | true  |

	### EvaluationSchemeComponent [LINE] -- one weighted ingredient of a scheme, or a block that groups ingredients
		- id
		- uuid
		- evaluation_scheme_id             -- FK EvaluationScheme -- the scheme
		- parent_id                        -- FK self nullable -- the block this component sits in; NULL = top level
		- component_type_lookup_value_id   -- FK LookupValue (EVALUATION_COMPONENT_TYPE)
		- evaluator_source_lookup_value_id -- FK LookupValue (EVALUATOR_SOURCE)
		- evaluation_criteria_set_id       -- FK EvaluationCriteriaSet nullable -- the set rated; see the rule below
		- weight_percent                   -- numeric(5,2) -- top level: share of the result; child: share in its block
		- min_evaluators                   -- integer nullable -- fewest raters needed, e.g. 3 peers
		- is_anonymous                     -- bool -- true = the subject does not see who rated
		- missing_rule_lookup_value_id     -- FK LookupValue (COMPONENT_MISSING_RULE)
		- order                            -- integer -- position inside the scheme or block
		- state
		-- evaluation_criteria_set_id is required for criteria_rating, stakeholder_rating and survey_result
		-- missing_rule: what happens when fewer than min_evaluators rate by the due date or an approved extension
		-- top-level components sum to PerformanceFramework.score_max (100); a child gets block weight x its weight /
		--   the sum of its siblings, so children need no particular total
		-- ScorecardObjective.evaluation_scheme_component_id pins an objective to one component; no row is scored twice
		> examples:
			| id | scheme            | parent | component_type   | evaluator   | criteria_set           | weight |
			| -- | ----------------- | ------ | ---------------- | ----------- | ---------------------- | ------ |
			| 1  | ET404_INSTITUTION | --     | plan_achievement | system      | --                     | 80.00  |
			| 2  | ET404_INSTITUTION | --     | criteria_rating  | stakeholder | ET404_F18_CITIZEN_WING | 20.00  |
			| 10 | ET404_EMPLOYEE    | --     | plan_achievement | team        | --                     | 70.00  |
			| 11 | ET404_EMPLOYEE    | --     | criteria_rating  | committee   | ET404_F14_BEHAVIOUR    | 15.00  |
			| 12 | ET404_EMPLOYEE    | --     | criteria_rating  | supervisor  | ET404_F14_BEHAVIOUR    | 10.00  |
			| 13 | ET404_EMPLOYEE    | --     | criteria_rating  | self        | ET404_F14_BEHAVIOUR    | 5.00   |
			| 35 | AAU_EMPLOYEE      | 34     | criteria_rating  | supervisor  | AAU_ATTITUDE           | 15.00  |
			| 36 | AAU_EMPLOYEE      | 34     | criteria_rating  | peer        | AAU_ATTITUDE           | 30.00  |
			| 37 | AAU_EMPLOYEE      | 34     | criteria_rating  | self        | AAU_ATTITUDE           | 10.00  |

	### PerformanceConsequenceRule [LINE] -- "this rating, this many times in a row, leads to that" rule of a framework
		- id
		- uuid
		- performance_framework_id         -- FK PerformanceFramework -- the framework
		- code                             -- unique per framework
		- name                             -- jsonb
		- rating_level_id                  -- FK RatingLevel -- the band that triggers the rule
		- consecutive_count                -- integer -- evaluations in a row that must reach the band or go past it
		- requires_prior_capacity_building -- bool -- counts only evaluations after a closed PerformanceImprovementPlan
		- consequence_type_lookup_value_id -- FK LookupValue (CONSEQUENCE_TYPE)
		- description                      -- jsonb nullable -- legal wording
		- is_automatic                     -- bool -- true = the system drafts the consequence; Workflow approves it
		- state
		> examples:
			| id | framework        | code           | level    | in_a_row | prior_plan | consequence       | auto |
			| -- | ---------------- | -------------- | -------- | -------- | ---------- | ----------------- | ---- |
			| 1  | ET_DIRECTIVE_404 | ET404_REWARD   | MEDIUM   | 1        | false      | recognition       | true |
			| 2  | ET_DIRECTIVE_404 | ET404_CAPACITY | LOW      | 1        | false      | capacity_building | true |
			| 3  | ET_DIRECTIVE_404 | ET404_DEMOTE   | LOW      | 2        | true       | demotion          | true |
			| 4  | ET_DIRECTIVE_404 | ET404_DISMISS  | VERY_LOW | 3        | true       | dismissal         | true |
			| 8  | CORPORATE_BSC    | BSC_MERIT      | EXCEEDS  | 1        | false      | merit_increase    | true |

	### TopPerformerRule [LINE] -- one best-performer selection a framework runs: how often, among whom, how many win
		- id
		- uuid
		- performance_framework_id         -- FK PerformanceFramework -- the framework
		- code                             -- unique per framework: MONTHLY_BEST, FRONT_RUNNER
		- name                             -- jsonb
		- period_type_lookup_value_id      -- FK LookupValue (PERFORMANCE_PERIOD_TYPE) -- the selection window
		- scope_lookup_value_id            -- FK LookupValue (TOP_PERFORMER_SCOPE) -- the population ranked together
		- ranking_basis_lookup_value_id    -- FK LookupValue (RANKING_BASIS) -- the score used to rank
		- winners_per_scope                -- integer nullable -- NULL = everyone who reaches min_rating_level
		- min_rating_level_id              -- FK RatingLevel nullable -- the lowest band a winner may have
		- nominator_source_lookup_value_id -- FK LookupValue (EVALUATOR_SOURCE) nullable -- NULL = ranked by the system
		- consequence_type_lookup_value_id -- FK LookupValue (CONSEQUENCE_TYPE) nullable -- what a winner receives
		- order                            -- integer -- display order
		- state
		-- UNIQUE (performance_framework_id, code)
		-- the head of the scope unit approves the selection through its Workflow; no rows = no selection
		> examples:
			| id | framework        | code              | period    | scope             | basis            | winners |
			| -- | ---------------- | ----------------- | --------- | ----------------- | ---------------- | ------- |
			| 1  | ET_DIRECTIVE_404 | MONTHLY_BEST      | month     | organization_unit | total            | 1       |
			| 2  | ET_DIRECTIVE_404 | FRONT_RUNNER      | half_year | entity            | total            | --      |
			| 3  | DIMENSIONAL_BSC  | BEST_TASK         | half_year | organization_unit | plan_achievement | 3       |
			| 4  | DIMENSIONAL_BSC  | BEST_BEHAVIOUR    | half_year | organization_unit | criteria_rating  | 3       |
			| 5  | CORPORATE_BSC    | EMPLOYEE_OF_MONTH | month     | organization_unit | total            | 1       |

	### AppealStageRule [LINE] -- one step of the appeal ladder: order, filing and decision limits, legal basis
		- id
		- uuid
		- performance_framework_id         -- FK PerformanceFramework -- the framework
		- stage_lookup_value_id            -- FK LookupValue (APPEAL_STAGE)
		- order                            -- integer -- 1 = first; step n+1 opens once step n is decided or overdue
		- filing_due_days                  -- integer nullable -- days the employee has to file this step
		- filing_clock_lookup_value_id     -- FK LookupValue (APPEAL_FILING_CLOCK) nullable -- NULL = subject_signature
		- decision_due_days                -- integer nullable -- days the handler has to decide the appeal
		- legal_basis                      -- jsonb nullable -- the rule the step rests on, printed on the decision
		- state
		-- UNIQUE (performance_framework_id, stage_lookup_value_id)
		-- filing_due_days counts from filing_clock; subject_signature = Appraisal.employee_signed_at
		-- no rows = no appeal through PMS; a step not listed cannot be filed; the highest order is final
		> examples:
			| id | framework        | stage               | order | filing | decide | legal_basis (en)             |
			| -- | ---------------- | ------------------- | ----- | ------ | ------ | ---------------------------- |
			| 1  | ET_DIRECTIVE_404 | supervisor          | 1     | --     | --     | Directive 404/2013 art. 12.1 |
			| 2  | ET_DIRECTIVE_404 | grievance_committee | 2     | --     | --     | Proc. 1064/2010 art. 77/5    |
			| 3  | ET_DIRECTIVE_404 | external_tribunal   | 3     | --     | --     | Reg. 77/94 art. 35.1         |
			| 4  | CORPORATE_BSC    | supervisor          | 1     | 10     | 5      | Company grievance policy s.4 |
			| 5  | CORPORATE_BSC    | grievance_committee | 2     | 10     | 20     | Company grievance policy s.5 |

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


#14.2 Strategy foundation

	-- Where the organisation stands and its multi-year plan: why it exists, where it is going, which
	-- objectives get it there and how they cause one another. Who holds each standing PMS role
	-- (prepare, approve, cascade, evaluate, review, hear grievances) is set here too.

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


#14.3 Measure dictionary and long-range targets

	-- A measure (KPI) is defined once here, with its full data dictionary, and placed on scorecards
	-- in 14.5. A strategic plan picks measures for its objectives and sets their long-range targets.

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


#14.4 Initiatives and results-based budget

	-- Initiatives are the programmes, projects and major activities that close the gap between baseline
	-- and target. Each carries its budget request, the objectives it serves, its milestones, what it
	-- needs, who answers for it, and the scores that rank it for funding.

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


#14.5 Periods, scorecards, cascading and agreement

	-- One scorecard shape serves every subject: the organisation, a unit, a board, a team, a programme and
	-- an employee. A scorecard places objectives and measures for one subject in one period; cascading links
	-- each row to the row above it, and the agreement is the signed commitment to the plan.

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


#14.6 Action plans and actuals

	-- The plan goes down from the period target to the quarter, month, week and day.
	-- Readings and progress reports come back up the line; each sign-off decides whether a figure counts.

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

#14.7 Monitoring and review

	-- Performance is followed up all the time, at every level: who met, what they saw, what they decided,
	-- and whether it got done. Feedback outside meetings and the monthly result of each person live here too.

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


#14.8 Evaluation

	-- Turns plans and readings into results: surveys and outside ratings, permission to evaluate late,
	-- special cases (leave, transfer ...), the measured result of every scorecard, calibration of the
	-- spread of levels, the person's appraisal, strengths and gaps, the annual summary and integrity checks.

	### PerformanceSurvey [DIST] -- one survey or outside rating run with a criteria set: citizens, customers, staff
		- id
		- uuid
		- code                             -- from DocumentSequence (PSV-2018EC-0004)
		- name                             -- jsonb
		- tenant_id
		- entity_id                        -- FK Entity -- the organisation being rated
		- performance_period_id            -- FK PerformancePeriod -- the period the survey belongs to
		- evaluation_criteria_set_id       -- FK EvaluationCriteriaSet -- the questions asked
		- organization_unit_id             -- FK OrganizationUnit nullable -- the unit rated; NULL = whole organisation
		- stakeholder_group_id             -- FK StakeholderGroup nullable -- the body that rates (a citizen wing)
		- survey_state_lookup_value_id     -- FK LookupValue (SURVEY_STATE)
		- opens_at                         -- timestamp nullable -- when answers open
		- closes_at                        -- timestamp nullable -- when answers close
		- method                           -- jsonb nullable -- sampling method or professional standard followed
		- population_size                  -- integer nullable -- how many people could answer
		- response_count                   -- integer nullable -- answers received, frozen when analysed
		- result_score                     -- numeric(6,2) nullable -- weighted mean on the framework scale, frozen
		- conducted_by_party_id            -- XFK Party nullable -- the outside firm, when the survey is outsourced
		- user_id
		- state
		-- the survey report is a DocumentAttachment on the survey's core Document
		-- a Measure reads result_score through ScorecardMeasureActual (source_type 'PerformanceSurvey')
		> examples:
			| id | code            | name (en)                  | period       | group | state    | responses | score |
			| -- | --------------- | -------------------------- | ------------ | ----- | -------- | --------- | ----- |
			| 1  | PSV-2018EC-0001 | Citizen-wing evaluation H1 | PP-2018EC-H1 | 1     | analysed | 9         | 78.40 |
			| 2  | PSV-2018EC-0002 | Customer satisfaction 2018 | PP-2018EC    | --    | open     | 412       | --    |
			| 3  | PSV-FY27-0001   | Guest satisfaction Q1      | PP-FY2027    | --    | closed   | 1830      | 86.10 |
			| 4  | PSV-FY27-0002   | Scorecard effectiveness    | PP-FY2027    | --    | draft    | --        | --    |
			| 5  | PSV-2026-0001   | Donor consortium review    | PP-2026      | 4     | draft    | --        | --    |

	### PerformanceSurveyResponse [LINE] -- one respondent's completed form
		- id
		- uuid
		- tenant_id
		- entity_id
		- performance_survey_id            -- FK PerformanceSurvey -- the survey
		- respondent_type_lookup_value_id  -- FK LookupValue (SURVEY_RESPONDENT_TYPE)
		- stakeholder_group_member_id      -- FK StakeholderGroupMember nullable -- the group member who answered
		- party_id                         -- XFK Party nullable -- a known customer
		- employee_id                      -- XFK Employee nullable -- the employee who answered; NULL when anonymous
		- committee_id                     -- XFK Committee nullable -- a committee answering as one voice
		- score                            -- numeric(6,2) nullable -- this form's weighted result, frozen
		- comment                          -- jsonb nullable -- the respondent's remarks
		- submitted_at                     -- timestamp -- when the form was submitted
		- state
		-- CHECK (app-level): only the column that matches respondent_type is set, the others are NULL:
		--   stakeholder -> stakeholder_group_member_id (its party is read from the member row),
		--   customer -> party_id, employee -> employee_id, committee -> committee_id
		> examples:
			| id | survey | respondent_type | member | party | score | submitted_at         |
			| -- | ------ | --------------- | ------ | ----- | ----- | -------------------- |
			| 1  | 1      | stakeholder     | 1      | --    | 81.00 | 2027-01-12T08:00:00Z |
			| 2  | 1      | stakeholder     | 2      | --    | 74.00 | 2027-01-12T08:20:00Z |
			| 3  | 1      | stakeholder     | 3      | --    | 80.00 | 2027-01-12T08:40:00Z |
			| 4  | 3      | customer        | --     | 8840  | 90.00 | 2026-09-30T17:00:00Z |
			| 5  | 3      | anonymous       | --     | --    | 70.00 | 2026-10-01T09:12:00Z |

	### PerformanceSurveyAnswer [LINE] -- one criterion rated on a response
		- id
		- uuid
		- tenant_id
		- entity_id
		- performance_survey_response_id   -- FK PerformanceSurveyResponse -- the response
		- evaluation_criterion_id          -- FK EvaluationCriterion -- the criterion rated
		- rating_scale_point_id            -- FK RatingScalePoint -- the point chosen
		- weighted_score                   -- numeric(7,3) -- point score_percent x criterion weight / 100, frozen
		- comment                          -- jsonb nullable -- remark on this criterion
		- state
		-- UNIQUE (performance_survey_response_id, evaluation_criterion_id)
		> examples:
			| id | response | criterion (en)                                              | point     | weighted |
			| -- | -------- | ----------------------------------------------------------- | --------- | -------- |
			| 1  | 1        | Involves the citizen wing in planning and review (10 %)     | High      | 8.000    |
			| 2  | 1        | Serves the public and puts the public interest first (15 %) | High      | 12.000   |
			| 3  | 1        | Publishes and keeps the citizens\' charter (15 %)            | Very high | 15.000   |
			| 4  | 1        | Acts on feedback from citizens (10 %)                       | Medium    | 6.000    |
			| 5  | 1        | Resolves good-governance problems as planned (15 %)         | High      | 12.000   |

	### EvaluationExtensionRequest [DIST] -- a request to evaluate after the evaluation window has closed
		- id
		- uuid
		- code                             -- from DocumentSequence (EXR-2018EC-0003)
		- tenant_id
		- entity_id
		- performance_period_id            -- FK PerformancePeriod -- the period whose evaluation window was missed
		- requested_by_employee_id         -- XFK Employee -- the evaluator who is late
		- organization_unit_id             -- FK OrganizationUnit nullable -- scope: evaluatees in this unit; NULL = all
		- employee_id                      -- XFK Employee nullable -- scope narrowed to one evaluatee
		- reason                           -- jsonb -- why the evaluation is late
		- requested_until                  -- date -- the new deadline asked for
		- request_state_lookup_value_id    -- FK LookupValue (EXTENSION_REQUEST_STATE)
		- granted_until                    -- date nullable -- the date the window is actually reopened to
		- decided_by_employee_id           -- XFK Employee nullable -- the head who decided
		- decided_at                       -- timestamp nullable -- when it was decided
		- decision_note                    -- jsonb nullable -- the reasons for the decision
		- disciplinary_case_id             -- FK DisciplinaryCase nullable -- the HR penalty case, when one is imposed
		- user_id
		- state
		-- after PerformancePeriod.evaluation_due_date an Appraisal or ScorecardEvaluation may be written only
		--   under an approved or approved_with_penalty request that covers it, and only until granted_until
		> examples:
			| id | code            | period       | by  | scope   | until      | request_state         | granted    |
			| -- | --------------- | ------------ | --- | ------- | ---------- | --------------------- | ---------- |
			| 1  | EXR-2018EC-0001 | PP-2018EC-H1 | 202 | unit 51 | 2027-01-28 | approved              | 2027-01-28 |
			| 2  | EXR-2018EC-0002 | PP-2018EC-H1 | 207 | unit 52 | 2027-02-05 | approved_with_penalty | 2027-01-31 |
			| 3  | EXR-2018EC-0003 | PP-2018EC-H1 | 208 | emp 209 | 2027-01-25 | rejected              | --         |
			| 4  | EXR-FY27-0001   | PP-FY2027    | 44  | unit 2  | 2027-08-20 | submitted             | --         |
			| 5  | EXR-2017EC-0004 | PP-2017EC-H2 | 202 | unit 51 | 2026-07-30 | expired               | --         |

	### PerformanceSpecialCase [DIST] -- an exception (leave, illness, transfer ...) for one employee in one period
		- id
		- uuid
		- code                             -- from DocumentSequence (PSC-2018EC-0031)
		- tenant_id
		- entity_id
		- employee_id                      -- XFK Employee -- the person the condition applies to
		- performance_period_id            -- FK PerformancePeriod -- the evaluation period it affects
		- case_type_lookup_value_id        -- FK LookupValue (SPECIAL_CASE_TYPE) -- which condition
		- case_state_lookup_value_id       -- FK LookupValue (SPECIAL_CASE_STATE)
		- start_date                       -- date -- first day of the condition
		- end_date                         -- date nullable -- last day; NULL = still running at period close
		- absence_days                     -- numeric(6,1) nullable -- days lost in the period, from the work calendar
		- qualifying_service_months        -- numeric(4,1) nullable -- months worked; compared with min_service_months
		- treatment_lookup_value_id        -- FK LookupValue (SPECIAL_CASE_TREATMENT) -- decision, copied to Appraisal
		- previous_entity_id               -- FK Entity nullable -- transfer_in: the office whose result is carried over
		- previous_result_score            -- numeric(6,2) nullable -- imported score, certified by the previous office
		- previous_result_reference        -- text nullable -- the previous office's record number for that score
		- leave_request_id                 -- FK LeaveRequest nullable -- the approved HR leave the case rests on
		- employee_movement_id             -- FK EmployeeMovement nullable -- the transfer or appointment behind it
		- evidence_note                    -- jsonb nullable -- the certificate, letter or decision relied on
		- applied_rule_note                -- jsonb nullable -- in words: which rule and threshold gave the treatment
		- registered_by_employee_id        -- XFK Employee nullable -- who registered the case, normally HR
		- decided_by_employee_id           -- XFK Employee nullable -- who confirmed the treatment
		- decided_at                       -- timestamp nullable -- when the treatment was confirmed
		- workflow_id                      -- XFK Workflow nullable -- approval instance, where the tenant requires one
		- user_id
		- state
		-- UNIQUE (employee_id, performance_period_id, case_type_lookup_value_id, start_date)
		-- Appraisal.evaluation_basis and carried_from_appraisal_id are written from the treatment
		-- one employee may have several cases in a period: deduct each condition's days once; the treatment
		--   of the last applied case is the one written onto the Appraisal
		-- an applied case is read-only: withdraw it with a cancelled row and a re-run, never an edit
		-- PMS never re-approves leave; the evidence file is a DocumentAttachment on the case's Document
		> examples:
			| id | code            | emp | case_type         | start      | absence | months | treatment              |
			| -- | --------------- | --- | ----------------- | ---------- | ------- | ------ | ---------------------- |
			| 1  | PSC-2018EC-0031 | 206 | maternity_leave   | 2026-08-01 | 88.0    | 2.0    | carry_forward_previous |
			| 2  | PSC-2018EC-0032 | 205 | certified_illness | 2026-09-10 | 22.0    | 5.0    | prorate                |
			| 3  | PSC-2018EC-0033 | 211 | probation         | 2026-07-08 | --      | 4.0    | use_probation_result   |
			| 4  | PSC-2018EC-0034 | 212 | transfer_in       | 2026-10-01 | --      | 3.0    | import_previous_office |
			| 5  | PSC-2018EC-0035 | 213 | study_leave       | 2026-07-08 | 180.0   | 0.0    | not_evaluated          |

	### ScorecardEvaluation [DIST] -- the measured result of one scorecard for one evaluation window, at any level
		- id
		- uuid
		- code                             -- from DocumentSequence (SEV-2018EC-0002)
		- tenant_id
		- entity_id
		- scorecard_id                     -- FK Scorecard -- the plan being evaluated
		- performance_period_id            -- FK PerformancePeriod -- the window evaluated, e.g. half of an annual plan
		- evaluation_scheme_id             -- FK EvaluationScheme -- the scheme that combines the result components
		- evaluation_state_lookup_value_id -- FK LookupValue (SCORECARD_EVALUATION_STATE)
		- plan_score                       -- numeric(6,2) nullable -- weighted measure achievement, 0-100, frozen
		- total_score                      -- numeric(6,2) nullable -- the result after all scheme components
		- rating_level_id                  -- FK RatingLevel nullable -- the level of the total score
		- summary                          -- jsonb nullable -- the evaluator's summary
		- verified_by_employee_id          -- XFK Employee nullable -- the unit head who verified it
		- verified_at                      -- timestamp nullable -- when the unit head verified it
		- approved_by_employee_id          -- XFK Employee nullable -- next-level head or result_approval mandate holder
		- committee_id                     -- XFK Committee nullable -- committee that approves an organisation result
		- discussed_in_review_id           -- FK PerformanceReview nullable -- review that discussed it before approval
		- evaluation_extension_request_id  -- FK EvaluationExtensionRequest nullable -- the permission for a late result
		- legacy_import_batch_id           -- FK LegacyImportBatch nullable  [FOLLOW-UP MIGRATION] -- spreadsheet import
		- performance_framework_id         -- FK PerformanceFramework nullable -- rulebook version it was computed under
		- performance_form_template_id     -- FK PerformanceFormTemplate nullable -- template version it was signed on
		- agreement_exception_reason       -- jsonb nullable -- why it was computed with no signed PerformanceAgreement
		- agreement_exception_approved_by_employee_id -- XFK Employee nullable -- who allowed that
		- agreement_exception_approved_at  -- timestamp nullable -- when that was allowed
		- workflow_id                      -- XFK Workflow nullable -- approval instance
		- approved_at                      -- timestamp nullable -- when the result was approved
		- user_id
		- state
		-- UNIQUE (scorecard_id, performance_period_id)
		-- on an employee scorecard this row holds only the measured part: ratings, agreement and the final
		--   level are on Appraisal, whose plan_achievement component reads this row
		-- an employee result is signed by the manager here (verified_by / verified_at) and by the employee
		--   on the Appraisal (employee_signed_at)
		> examples:
			| id | code            | sc | period       | eval_state   | plan  | total | level  | verif | appr |
			| -- | --------------- | -- | ------------ | ------------ | ----- | ----- | ------ | ----- | ---- |
			| 1  | SEV-2018EC-0002 | 2  | PP-2018EC-H1 | approved     | 86.40 | 86.40 | HIGH   | 202   | 201  |
			| 2  | SEV-2018EC-0003 | 9  | PP-2018EC-H1 | verified     | 71.20 | 71.20 | MEDIUM | 207   | --   |
			| 3  | SEV-2018EC-0001 | 1  | PP-2018EC-H1 | under_review | 82.00 | 81.28 | HIGH   | --    | --   |
			| 6  | SEV-2018EC-0042 | 3  | PP-2018EC-H1 | approved     | 93.60 | --    | --     | 202   | 202  |
			| 5  | SEV-2026-0003   | 5  | PP-2026      | computed     | 74.00 | --    | --     | --    | --   |

	### ScorecardEvaluationMeasure [LINE] -- one placed measure inside an evaluation: target, actual and score, frozen
		- id
		- uuid
		- tenant_id
		- entity_id
		- scorecard_evaluation_id          -- FK ScorecardEvaluation -- the evaluation
		- scorecard_measure_id             -- FK ScorecardMeasure -- the placement; one row per measure dimension
		- target_value                     -- numeric(18,4) nullable -- target of this window (ScorecardMeasureTarget)
		- actual_value                     -- numeric(18,4) nullable -- aggregated from ScorecardMeasureActual
		- rating_scale_point_id            -- FK RatingScalePoint nullable -- level of a qualitative or banded measure
		- level_value                      -- numeric(5,2) nullable -- level used when not a whole point (a panel mean)
		- achievement_percent              -- numeric(7,2) nullable -- by polarity, operator and scoring method; capped
		- is_bonus                         -- bool -- copy of ScorecardMeasure.is_bonus: adds on top of the plan score
		- effective_weight_percent         -- numeric(7,4) -- the leaf's share of the scorecard total, frozen
		- weighted_score                   -- numeric(7,3) nullable -- achievement x weight / 100; sums to plan_score
		- evaluator_note                   -- jsonb nullable -- problems met or evidence accepted
		- state
		-- UNIQUE (scorecard_evaluation_id, scorecard_measure_id)
		-- rows are written for leaf placements only; a component's effective weight = its share x its
		--   composite's effective weight / 100
		-- a bonus row adds within the framework cap; ScorecardMeasure.aggregation wins over Measure.aggregation
		> examples:
			| id | evaluation | measure   | target   | actual   | achieve_% | weight_% | weighted |
			| -- | ---------- | --------- | -------- | -------- | --------- | -------- | -------- |
			| 1  | 6          | 3 (IP01)  | 5.0000   | 5.6000   | 89.29     | 14.4000  | 12.857   |
			| 2  | 6          | 4 (IP05)  | 320.0000 | 336.0000 | 100.00    | 9.6000   | 9.600    |
			| 3  | 1          | 2 (IP01)  | 6.0000   | 5.9000   | 100.00    | 14.0000  | 14.000   |
			| 4  | 3          | 1 (C01)   | 66.0000  | 64.0000  | 96.97     | 15.0000  | 14.545   |
			| 5  | 5          | 21 (OC1a) | 42.0000  | 38.0000  | 90.48     | 25.0000  | 22.619   |

	### ScorecardEvaluationMeasureRating [LINE] -- one panel member's level for one measure row of an evaluation
		- id
		- uuid
		- tenant_id
		- entity_id
		- scorecard_evaluation_measure_id  -- FK ScorecardEvaluationMeasure -- the measure row being graded
		- evaluator_employee_id            -- XFK Employee nullable -- the panel member who gave this level
		- evaluator_committee_id           -- XFK Committee nullable -- a committee grading as one voice
		- evaluator_party_id               -- XFK Party nullable -- an outside evaluator: board member, donor reviewer
		- rating_scale_point_id            -- FK RatingScalePoint -- the level given, 4 (best) .. 1
		- comment                          -- jsonb nullable -- the evaluator's reason
		- rated_at                         -- timestamp nullable -- when entered; locked once the evaluation moves on
		- state
		-- UNIQUE (scorecard_evaluation_measure_id, evaluator_employee_id, evaluator_committee_id, evaluator_party_id)
		--       NULLS NOT DISTINCT
		-- CHECK (database): exactly one of evaluator_employee_id / evaluator_committee_id / evaluator_party_id
		--   is NOT NULL
		-- used where a panel grades measures instead of computing them
		-- ScorecardEvaluationMeasure.level_value = the mean of these rows' point values (2 decimals); its
		--   rating_scale_point_id = the point nearest that mean (a tie goes to the lower point)
		> examples:
			| id | measure_row | employee | committee | level | comment (en)                            |
			| -- | ----------- | -------- | --------- | ----- | --------------------------------------- |
			| 1  | 4 (C01)     | 201      | --        | 3     | Survey sample too small in two branches |
			| 2  | 4 (C01)     | 202      | --        | 4     | --                                      |
			| 3  | 4 (C01)     | 203      | --        | 3     | --                                      |
			| 4  | 5 (OC1a)    | --       | 21        | 2     | Data from two woredas still provisional |
			| 5  | 3 (IP01)    | 207      | --        | 4     | --                                      |

	### ScorecardEvaluationActivity [LINE] -- one activity scored inside an evaluation: target, result, level, points
		- id
		- uuid
		- tenant_id
		- entity_id
		- scorecard_evaluation_id          -- FK ScorecardEvaluation -- the evaluation
		- scorecard_activity_id            -- FK ScorecardActivity -- the activity scored
		- activity_group_lookup_value_id   -- FK LookupValue (ACTIVITY_GROUP) -- copy of the block at evaluation time
		- target_value                     -- numeric(18,4) nullable -- sum of the window's ScorecardActivityTarget rows
		- actual_value                     -- numeric(18,4) nullable -- what was accomplished
		- achievement_percent              -- numeric(7,2) nullable -- actual vs target, read through the polarity
		- rating_scale_point_id            -- FK RatingScalePoint nullable -- level, from AchievementBand or a standard
		- level_value                      -- numeric(5,2) nullable -- mean level when several evaluators graded it
		- weight_percent                   -- numeric(5,2) -- copy of ScorecardActivity.weight_percent when evaluated
		- weighted_score                   -- numeric(7,3) nullable -- points; rows of one group sum to its block total
		- evaluator_note                   -- jsonb nullable -- why this level was given; what the performer may appeal
		- performance_survey_id            -- FK PerformanceSurvey nullable -- survey accepted as evidence for this line
		- order                            -- integer -- display order
		- state
		-- UNIQUE (scorecard_evaluation_id, scorecard_activity_id)
		-- rows are written when the evaluation is computed and are read-only after; a correction reopens
		--   the ScorecardEvaluation
		-- a scheme component with plan_content_source = scorecard_activities takes its 0-100 from these
		--   rows, filtered by its activity_group; the group totals add up to the plan_achievement components
		> examples:
			| id | eval | activity               | group           | target | actual | ach_%  | lvl | weight | points |
			| -- | ---- | ---------------------- | --------------- | ------ | ------ | ------ | --- | ------ | ------ |
			| 1  | 7    | Review 40 files weekly | objective       | 40.00  | 38.00  | 95.00  | 4   | 20.00  | 19.000 |
			| 2  | 7    | Draft one-window SOP   | initiative      | 1.00   | 1.00   | 100.00 | 4   | 10.00  | 10.000 |
			| 3  | 7    | Service-charter course | learning_growth | 1.00   | 0.00   | 0.00   | 1   | 5.00   | 1.250  |
			| 4  | 8    | Inspect 60 premises    | objective       | 60.00  | 44.00  | 73.33  | 2   | 25.00  | 12.500 |
			| 5  | 8    | Mentor two inspectors  | learning_growth | 2.00   | 2.00   | 100.00 | 4   | 5.00   | 5.000  |

	### ScorecardEvaluationComponent [LINE] -- one scheme component of a scorecard evaluation (plan 80 + citizens 20)
		- id
		- uuid
		- tenant_id
		- entity_id
		- scorecard_evaluation_id          -- FK ScorecardEvaluation -- the evaluation
		- evaluation_scheme_component_id   -- FK EvaluationSchemeComponent -- the component scored
		- performance_survey_id            -- FK PerformanceSurvey nullable -- rating source of a non-person subject
		- weight_percent                   -- numeric(5,2) -- copy of the scheme weight
		- raw_score                        -- numeric(6,2) nullable -- the component score, 0-100
		- weighted_score                   -- numeric(6,2) nullable -- raw x weight / 100
		- state
		-- UNIQUE (scorecard_evaluation_id, evaluation_scheme_component_id)
		-- every criteria-set rating of a non-person subject (unit, organisation ...) is a PerformanceSurvey
		> examples:
			| id | evaluation | component        | survey | weight | raw_score | weighted_score |
			| -- | ---------- | ---------------- | ------ | ------ | --------- | -------------- |
			| 1  | 3          | plan_achievement | --     | 80.00  | 82.00     | 65.60          |
			| 2  | 3          | criteria_rating  | 1      | 20.00  | 78.40     | 15.68          |
			| 3  | 1          | plan_achievement | --     | 100.00 | 86.40     | 86.40          |
			| 4  | 2          | plan_achievement | --     | 100.00 | 71.20     | 71.20          |
			| 5  | 5          | plan_achievement | --     | 70.00  | 74.00     | 51.80          |

	### AppraisalCalibration [DIST] -- one calibration of a unit's results for one period: is the spread credible?
		- id
		- uuid
		- tenant_id
		- entity_id
		- performance_period_id            -- FK PerformancePeriod -- the period calibrated
		- organization_unit_id             -- FK OrganizationUnit nullable -- the unit; NULL = whole organisation
		- calibration_state_lookup_value_id -- FK LookupValue (CALIBRATION_STATE)
		- committee_id                     -- XFK Committee nullable -- the calibration panel
		- held_at                          -- timestamp nullable -- when the session was held
		- headcount                        -- integer -- employees in scope, frozen
		- is_within_guide                  -- bool -- true = every level's count is inside its guide (rule below)
		- justification                    -- jsonb nullable -- required outside the guide: why the results are real
		- approved_by_employee_id          -- XFK Employee nullable -- who approved the calibration
		- released_at                      -- timestamp nullable -- when results were released to HR and the employees
		- released_by_employee_id          -- XFK Employee nullable -- who released them
		- distribution_snapshot            -- jsonb nullable -- per-level counts and percentages as released, frozen
		- user_id
		- state
		-- UNIQUE (performance_period_id, organization_unit_id)
		-- inside the guide: on every line calibrated_count (employee_count before calibration)
		--   <= ceil(headcount x guide_percent / 100)
		-- exists only when PerformanceFramework.distribution_policy <> none; evidence is a DocumentAttachment
		> examples:
			| id | period       | unit | cal_state  | heads | within | justification (en)                           |
			| -- | ------------ | ---- | ---------- | ----- | ------ | -------------------------------------------- |
			| 1  | PP-2018EC-H1 | 51   | approved   | 20    | true   | --                                           |
			| 2  | PP-2018EC-H1 | 52   | justified  | 14    | false  | 4 of 14 very high: targets exceeded, audited |
			| 3  | PP-2018EC-H1 | 53   | draft      | 9     | true   | --                                           |
			| 4  | PP-2018EC-H1 | --   | in_session | 43    | false  | --                                           |
			| 5  | PP-2017EC-H2 | 51   | approved   | 19    | true   | --                                           |

	### AppraisalCalibrationLine [LINE] -- one rating level inside a calibration: how many people landed there
		- id
		- uuid
		- tenant_id
		- entity_id
		- appraisal_calibration_id         -- FK AppraisalCalibration -- the calibration
		- rating_level_id                  -- FK RatingLevel -- the level
		- guide_percent                    -- numeric(5,2) nullable -- the guide share for this level, frozen
		- employee_count                   -- integer -- people at this level before calibration
		- calibrated_count                 -- integer nullable -- people at this level after calibration
		- actual_percent                   -- numeric(5,2) -- share of the headcount at this level, frozen
		- state
		-- UNIQUE (appraisal_calibration_id, rating_level_id)
		> examples:
			| id | calibration | rating_level | guide_% | employees | calibrated | actual_% |
			| -- | ----------- | ------------ | ------- | --------- | ---------- | -------- |
			| 1  | 1           | VERY_HIGH    | 5.00    | 1         | 1          | 5.00     |
			| 2  | 1           | HIGH         | 15.00   | 4         | 3          | 15.00    |
			| 3  | 1           | MEDIUM       | 60.00   | 11        | 12         | 60.00    |
			| 4  | 1           | LOW          | 15.00   | 3         | 3          | 15.00    |
			| 5  | 1           | VERY_LOW     | 5.00    | 1         | 1          | 5.00     |

	### Appraisal [DIST] -- one person's evaluation for one period; HR CompensationProposal.appraisal_id points here
		- id
		- uuid
		- code                             -- from DocumentSequence (APR-2018EC-0142)
		- tenant_id
		- entity_id
		- performance_period_id            -- FK PerformancePeriod -- a period of the framework's evaluation_period_type
		- employee_id                      -- XFK Employee -- the person evaluated
		- scorecard_id                     -- FK Scorecard nullable -- personal scorecard; NULL if not evaluated on one
		- evaluation_scheme_id             -- FK EvaluationScheme -- copied from Scorecard.evaluation_scheme_id
		- subject_lookup_value_id          -- FK LookupValue (APPRAISAL_SUBJECT)
		- organization_unit_id             -- FK OrganizationUnit -- unit at evaluation time (unit_leader: the unit led)
		- job_position_id                  -- FK JobPosition nullable -- position at evaluation time
		- job_grade_id                     -- FK JobGrade nullable -- grade at evaluation time
		- appraiser_employee_id            -- XFK Employee nullable -- the immediate supervisor
		- appraisal_state_lookup_value_id  -- FK LookupValue (APPRAISAL_STATE)
		- evaluation_basis_lookup_value_id -- FK LookupValue (EVALUATION_BASIS)
		- months_in_service                -- numeric(4,1) nullable -- months worked, leave and late hire deducted
		- carried_from_appraisal_id        -- FK self nullable -- the earlier result reused when service is too short
		- external_result_note             -- jsonb nullable -- result brought from the previous employer institution
		- plan_score                       -- numeric(6,2) nullable -- 0-100 achievement of the scorecard, frozen
		- criteria_score                   -- numeric(6,2) nullable -- 0-100 behaviour and leadership rating, frozen
		- total_score                      -- numeric(6,2) nullable -- sum of AppraisalComponent.weighted_score
		- calibrated_score                 -- numeric(6,2) nullable -- set if calibration moved it; total_score stays
		- appraisal_calibration_id         -- FK AppraisalCalibration nullable -- the session that set calibrated_score
		- calibration_note                 -- jsonb nullable -- why calibration moved it; required with calibrated_score
		- rating_level_id                  -- FK RatingLevel nullable -- level of the final score
		- improvement_note                 -- jsonb nullable -- what must improve next period
		- appraiser_summary                -- jsonb nullable -- the appraiser's overall comment
		- employee_agreement_lookup_value_id -- FK LookupValue (APPRAISAL_AGREEMENT) nullable
		- exceptional_accomplishments      -- jsonb nullable -- what the person achieved that no plan asked for
		- employee_comment                 -- jsonb nullable -- the employee's remarks, whether they agree or not
		- disagreement_reason              -- jsonb nullable -- why the employee disagrees
		- employee_signed_at               -- timestamp nullable -- when the employee signed
		- appraiser_signed_at              -- timestamp nullable -- when the appraiser signed
		- approved_by_employee_id          -- XFK Employee nullable -- final approver named by the workflow
		- approved_at                      -- timestamp nullable -- when it was approved
		- evaluation_extension_request_id  -- FK EvaluationExtensionRequest nullable -- permission for a late appraisal
		- performance_special_case_id      -- FK PerformanceSpecialCase nullable -- case that set basis and months
		- performance_framework_id         -- FK PerformanceFramework nullable -- rulebook version it was computed under
		- performance_form_template_id     -- FK PerformanceFormTemplate nullable -- template version it was signed on
		- is_distribution_exception        -- bool -- true = released although outside the distribution guide
		- distribution_exception_reason    -- jsonb nullable -- written justification; required when the flag is true
		- distribution_exception_approved_by_employee_id -- XFK Employee nullable -- who approved the exception
		- distribution_exception_approved_at -- timestamp nullable -- when the exception was approved
		- legacy_import_batch_id           -- FK LegacyImportBatch nullable  [FOLLOW-UP MIGRATION] -- spreadsheet import
		- workflow_id                      -- XFK Workflow nullable -- approval instance
		- user_id
		- state
		-- UNIQUE (performance_period_id, employee_id)
		-- carried_from_appraisal_id is set when months_in_service < PerformanceFramework.min_service_months
		-- employee_signed_at and appraiser_signed_at are the legal signatures (authenticated user and time);
		--   the signed sheet is a DocumentAttachment, filed in the employee's personal file
		> examples:
			| id  | emp | subject     | appr_state   | basis           | plan  | crit  | total | level | agree     |
			| --- | --- | ----------- | ------------ | --------------- | ----- | ----- | ----- | ----- | --------- |
			| 142 | 204 | employee    | completed    | normal          | 93.60 | 88.00 | 91.92 | HIGH  | agreed    |
			| 143 | 205 | employee    | disputed     | partial_service | 58.00 | 66.00 | 60.40 | LOW   | disagreed |
			| 144 | 206 | employee    | completed    | carried_forward | --    | --    | 84.00 | HIGH  | agreed    |
			| 145 | 202 | unit_leader | acknowledged | normal          | 86.40 | 90.00 | 87.48 | HIGH  | agreed    |
			| 107 | 22  | employee    | self_review  | normal          | --    | --    | --    | --    | --        |

	### AppraisalComponent [LINE] -- one scheme component per evaluator on an appraisal
		- id
		- uuid
		- tenant_id
		- entity_id
		- appraisal_id                     -- FK Appraisal -- the appraisal
		- evaluation_scheme_component_id   -- FK EvaluationSchemeComponent -- the component
		- evaluator_employee_id            -- XFK Employee nullable -- supervisor, self, a peer or a subordinate
		- performance_team_id              -- FK PerformanceTeam nullable -- a team rating as one voice
		- evaluator_committee_id           -- XFK Committee nullable -- a committee rating as one voice
		- evaluator_party_id               -- XFK Party nullable -- an outside rater
		- scorecard_evaluation_id          -- FK ScorecardEvaluation nullable -- own or unit result (see rule)
		- component_state_lookup_value_id  -- FK LookupValue (APPRAISAL_COMPONENT_STATE)
		- weight_percent                   -- numeric(5,2) -- weight copy; raters of one component share it equally
		- raw_score                        -- numeric(6,2) nullable -- the component score, 0-100
		- weighted_score                   -- numeric(6,2) nullable -- raw x weight / 100
		- comments                         -- jsonb nullable -- the evaluator's comments
		- submitted_at                     -- timestamp nullable -- when the evaluator submitted
		- state
		-- scorecard_evaluation_id: for plan_achievement the measured result of the person's own scorecard;
		--   for unit_result the approved result of the unit a leader heads
		> examples:
			| id | appr | component                    | emp | team | comm | eval | state     | wt    | raw   | wtd   |
			| -- | ---- | ---------------------------- | --- | ---- | ---- | ---- | --------- | ----- | ----- | ----- |
			| 1  | 142  | plan_achievement / team      | --  | 1    | --   | 6    | submitted | 70.00 | 93.60 | 65.52 |
			| 2  | 142  | criteria_rating / committee  | --  | --   | 24   | --   | submitted | 15.00 | 90.00 | 13.50 |
			| 3  | 142  | criteria_rating / supervisor | 202 | --   | --   | --   | submitted | 10.00 | 86.00 | 8.60  |
			| 4  | 142  | criteria_rating / self       | 204 | --   | --   | --   | submitted | 5.00  | 86.00 | 4.30  |
			| 5  | 145  | unit_result / system         | --  | --   | --   | 1    | submitted | 70.00 | 86.40 | 60.48 |

	### AppraisalCriterionRating [LINE] -- one criterion rated inside a criteria component (behaviour, leadership)
		- id
		- uuid
		- tenant_id
		- entity_id
		- appraisal_component_id           -- FK AppraisalComponent nullable -- the criteria component it was given in
		- evaluation_criterion_id          -- FK EvaluationCriterion -- the criterion
		- rating_scale_point_id            -- FK RatingScalePoint -- a point of the criteria set's rating scale
		- weight_percent                   -- numeric(5,2) -- copy of the criterion weight
		- weighted_score                   -- numeric(7,3) -- the frozen score of this criterion
		- comment                          -- jsonb nullable -- remark on this criterion
		- state
		-- UNIQUE (appraisal_component_id, evaluation_criterion_id)
		> examples:
			| id | component | criterion (en)                                      | point     | weight | weighted |
			| -- | --------- | --------------------------------------------------- | --------- | ------ | -------- |
			| 1  | 3         | Works guided by the institution\'s vision and values | High      | 10.00  | 8.000    |
			| 2  | 3         | Performs duties without waiting for the supervisor  | Very high | 5.00   | 5.000    |
			| 3  | 3         | Works in team spirit with the change army           | High      | 15.00  | 12.000   |
			| 4  | 3         | Serves customers with respect and ethics            | Very high | 10.00  | 10.000   |
			| 5  | 3         | Free of rent-seeking attitude and practice          | Very high | 10.00  | 10.000   |

	### PerformanceFinding [DIST] -- one strength or gap, found while planning a scorecard or at a person's evaluation
		- id
		- uuid
		- tenant_id
		- entity_id
		- scorecard_id                     -- FK Scorecard nullable -- found at planning (self-assessment)
		- appraisal_id                     -- FK Appraisal nullable -- found at evaluation; input to a remedial plan
		- source_lookup_value_id           -- FK LookupValue (EVALUATOR_SOURCE) -- who found it (self, supervisor ...)
		- kind_lookup_value_id             -- FK LookupValue (FINDING_KIND)
		- domain_lookup_value_id           -- FK LookupValue (GAP_DOMAIN) nullable -- NULL = unclassified
		- competency_lookup_value_id       -- FK LookupValue (COMPETENCY_CATALOG) nullable
		- description                      -- jsonb -- the strength or gap in words
		- order                            -- integer -- display order
		- user_id
		- state
		-- CHECK (database): exactly one of scorecard_id / appraisal_id is NOT NULL
		-- the planning form prints one row per GAP_DOMAIN value the entity uses, strength and gap side by
		--   side; it covers the scorecard's period (ScorecardLevel.period_type), never a fixed 6 months
		> examples:
			| id | sc | appr | source     | kind     | domain    | competency        | description (en)              |
			| -- | -- | ---- | ---------- | -------- | --------- | ----------------- | ----------------------------- |
			| 1  | 3  | --   | self       | strength | skill     | technical_mastery | Accurate, fast file checks    |
			| 2  | 3  | --   | self       | gap      | knowledge | --                | New e-licensing rules unknown |
			| 3  | 2  | --   | self       | gap      | process   | --                | Renewals need two signatures  |
			| 4  | -- | 143  | supervisor | gap      | attitude  | accountability    | Reports late; leaves backlog  |
			| 5  | -- | 143  | committee  | gap      | skill     | communication     | Cannot explain refusals well  |

	### AnnualAppraisalSummary [DIST] -- one employee's year, where people are evaluated more than once a year
		- id
		- uuid
		- tenant_id
		- entity_id
		- performance_period_id            -- FK PerformancePeriod -- the annual period
		- employee_id                      -- XFK Employee -- the person
		- legacy_import_batch_id           -- FK LegacyImportBatch nullable  [FOLLOW-UP MIGRATION] -- spreadsheet import
		- annual_score                     -- numeric(6,2) nullable -- combined by annual_result_method, frozen
		- rating_level_id                  -- FK RatingLevel nullable -- level of the annual score
		- approver_employee_id             -- XFK Employee nullable -- who approves the annual result
		- approver_comment                 -- jsonb nullable -- the approver's remarks
		- approver_signed_at               -- timestamp nullable -- when the approver signed
		- employee_comment                 -- jsonb nullable -- the employee's remarks
		- employee_signed_at               -- timestamp nullable -- when the employee signed
		- user_id
		- state
		-- UNIQUE (performance_period_id, employee_id)
		-- the half-year results are not copied here: they are the Appraisal rows of the child periods
		--   (PerformancePeriod.parent_id = performance_period_id)
		-- an upheld or partially_upheld appeal on a child-period Appraisal recomputes annual_score and
		--   rating_level_id and clears both signatures for re-signing
		> examples:
			| id | period    | employee | score | level     | approver | approver_signed_at   | employee_signed_at   |
			| -- | --------- | -------- | ----- | --------- | -------- | -------------------- | -------------------- |
			| 1  | PP-2017EC | 204      | 89.50 | HIGH      | 201      | 2026-07-20T08:00:00Z | 2026-07-20T09:00:00Z |
			| 2  | PP-2017EC | 205      | 63.10 | LOW       | 201      | 2026-07-20T08:10:00Z | 2026-07-21T07:00:00Z |
			| 3  | PP-2017EC | 206      | 84.00 | HIGH      | 201      | 2026-07-20T08:20:00Z | 2026-07-20T10:00:00Z |
			| 4  | PP-2017EC | 203      | 95.40 | VERY_HIGH | 201      | 2026-07-20T08:30:00Z | 2026-07-20T08:45:00Z |
			| 5  | PP-2017EC | 202      | 86.20 | HIGH      | 201      | 2026-07-20T08:40:00Z | 2026-07-20T11:00:00Z |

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


#14.9 Outcomes

	-- What an evaluation leads to: reward, pay, development or sanction, and the right to contest it.
	-- PMS only proposes. HR documents carry the action out (Recognition, EmployeeBonus, EmployeeMovement ...).

	### TopPerformerSelection [DIST] -- one best-performer selection run: one rule, one scope, one window
		- id
		- uuid
		- code                             -- from DocumentSequence (TPS-2018EC-0001)
		- tenant_id
		- entity_id
		- top_performer_rule_id            -- FK TopPerformerRule -- the rule that sets basis, winners and award
		- performance_period_id            -- FK PerformancePeriod -- the evaluation period the window falls in
		- window_start                     -- date -- first day of the window
		- window_end                       -- date -- last day of the window
		- organization_unit_id             -- FK OrganizationUnit nullable -- unit scope; also the unit of a team scope
		- performance_team_id              -- FK PerformanceTeam nullable -- team scope
		- selection_state_lookup_value_id  -- FK LookupValue (TOP_PERFORMER_SELECTION_STATE)
		- nominated_at                     -- timestamp nullable -- when the candidates were nominated
		- approved_by_employee_id          -- XFK Employee nullable -- head of the scope who approves
		- approved_at                      -- timestamp nullable -- when it was approved
		- workflow_id                      -- XFK Workflow nullable -- approval instance
		- user_id
		- state
		-- UNIQUE (entity_id, top_performer_rule_id, window_start, organization_unit_id, performance_team_id)
		--       NULLS NOT DISTINCT
		-- the team nominates; the head of the scope approves through core Workflow
		-- entity_id is in the key because a platform-seeded rule is shared by many entities
		> examples:
			| id | code            | rule              | period       | from       | unit | selection | approved_by |
			| -- | --------------- | ----------------- | ------------ | ---------- | ---- | --------- | ----------- |
			| 1  | TPS-2018EC-0001 | MONTHLY_BEST      | PP-2018EC-H1 | 2026-07-08 | 51   | approved  | 202         |
			| 2  | TPS-2018EC-0002 | MONTHLY_BEST      | PP-2018EC-H1 | 2026-07-08 | 52   | nominated | --          |
			| 3  | TPS-2018EC-0003 | MONTHLY_BEST      | PP-2018EC-H1 | 2026-08-07 | 51   | approved  | 202         |
			| 4  | TPS-2018EC-0010 | FRONT_RUNNER      | PP-2018EC-H1 | 2026-07-08 | --   | draft     | --          |
			| 5  | TPS-FY27-0002   | EMPLOYEE_OF_MONTH | PP-FY2027    | 2026-08-07 | 6    | approved  | 44          |

	### TopPerformerSelectionLine [LINE] -- one candidate in a selection; score and rank are frozen at approval
		- id
		- uuid
		- tenant_id
		- entity_id
		- top_performer_selection_id       -- FK TopPerformerSelection -- the selection run
		- employee_id                      -- XFK Employee -- the candidate
		- performance_monthly_result_id    -- FK PerformanceMonthlyResult nullable -- source when the window is a month
		- appraisal_id                     -- FK Appraisal nullable -- source when the window is one evaluation period
		- annual_appraisal_summary_id      -- FK AnnualAppraisalSummary nullable -- source when the window is the year
		- score                            -- numeric(6,2) -- ranking score on the rule's basis, frozen at approval
		- rank                             -- integer -- place in the scope at approval; ties share a rank
		- is_selected                      -- bool -- true = a winner, within winners_per_scope and min_rating_level
		- remark                           -- jsonb nullable -- free remark on the candidate
		- state
		-- UNIQUE (top_performer_selection_id, employee_id)
		-- CHECK (database): num_nonnulls(performance_monthly_result_id, appraisal_id, annual_appraisal_summary_id) = 1
		-- the source column used must match TopPerformerRule.period_type
		-- a winner's award is a PerformanceConsequence drafted from TopPerformerRule.consequence_type
		> examples:
			| id | selection | employee | monthly_result | appraisal | score | rank | is_selected |
			| -- | --------- | -------- | -------------- | --------- | ----- | ---- | ----------- |
			| 1  | 1         | 204      | 1              | --        | 91.00 | 1    | true        |
			| 2  | 1         | 205      | 3              | --        | 66.00 | 2    | false       |
			| 3  | 3         | 206      | 4              | --        | 95.00 | 1    | true        |
			| 4  | 3         | 204      | 2              | --        | 93.50 | 2    | false       |
			| 5  | 5         | 22       | 5              | --        | 88.00 | 1    | true        |

	### PerformanceConsequence [DIST] -- one action an evaluation triggers for a person (reward, training, sanction)
		- id
		- uuid
		- code                             -- from DocumentSequence (PCQ-2018EC-0017)
		- tenant_id
		- entity_id
		- employee_id                      -- XFK Employee -- the person concerned
		- appraisal_id                     -- FK Appraisal nullable -- the evaluation that triggered it
		- annual_appraisal_summary_id      -- FK AnnualAppraisalSummary nullable -- trigger when the rule reads the year
		- top_performer_selection_line_id  -- FK TopPerformerSelectionLine nullable -- trigger of a best-performer award
		- performance_consequence_rule_id  -- FK PerformanceConsequenceRule nullable -- NULL = by hand or best-performer
		- consequence_type_lookup_value_id -- FK LookupValue (CONSEQUENCE_TYPE)
		- consecutive_count                -- integer nullable -- evaluations in a row that were counted, frozen
		- consequence_state_lookup_value_id -- FK LookupValue (CONSEQUENCE_STATE)
		- linked_ref_type                  -- text nullable -- type of the HR document that carries it out (see below)
		- linked_ref_id                    -- integer nullable -- id of that HR document
		- justification                    -- jsonb nullable -- why the action is proposed
		- implementation_verified_at       -- timestamp nullable -- when someone checked it was really carried out
		- implementation_verified_by_employee_id -- XFK Employee nullable -- who checked it
		- implementation_note              -- jsonb nullable -- what the check found (training attended, demotion done)
		- performance_integration_message_id -- FK PerformanceIntegrationMessage nullable [FOLLOW-UP MIGRATION] -- link
		- workflow_id                      -- XFK Workflow nullable -- approval instance
		- decided_by_employee_id           -- XFK Employee nullable -- who approved or rejected it
		- decided_at                       -- timestamp nullable -- when it was decided
		- user_id
		- state
		-- blocked while an AppraisalAppeal on the same appraisal is open
		-- PMS only proposes: a demotion is an HR EmployeeMovement (the new JobGrade is chosen there),
		-- a dismissal an HR EmployeeSeparation
		-- linked_ref_type: Recognition | EmployeeBonus | CompensationProposal | TrainingNeed |
		-- PerformanceImprovementPlan | EmployeeMovement | EmployeeSeparation | DisciplinaryCase
		-- performance_integration_message_id is the message that carried it to payroll or HRMS
		-- consecutive_count is the evidence for a demotion or dismissal rule
		> examples:
			| id | code            | emp | appr | type              | state    | linked_ref                    |
			| -- | --------------- | --- | ---- | ----------------- | -------- | ----------------------------- |
			| 17 | PCQ-2018EC-0017 | 204 | 142  | recognition       | executed | Recognition 440               |
			| 18 | PCQ-2018EC-0018 | 205 | 143  | capacity_building | proposed | PerformanceImprovementPlan 12 |
			| 19 | PCQ-2017EC-0009 | 208 | 98   | demotion          | approved | EmployeeMovement 131          |
			| 20 | PCQ-FY26-0004   | 22  | 103  | merit_increase    | executed | CompensationProposal 12       |
			| 21 | PCQ-2018EC-0021 | 206 | 144  | recognition       | approved | --                            |
			| 22 | PCQ-2018EC-0022 | 204 | --   | recognition       | executed | Recognition 431               |

	### IncentivePlan [DIST] -- a variable-pay or reward plan tied to scorecard measures; only when uses_incentive is on
		- id
		- uuid
		- code                             -- unique per entity (INC-FY27-MGMT)
		- name                             -- jsonb
		- tenant_id
		- entity_id
		- performance_period_id            -- FK PerformancePeriod -- the period the plan pays for
		- scorecard_level_id               -- FK ScorecardLevel -- the scorecard level that drives it
		- organization_unit_id             -- FK OrganizationUnit nullable -- participant scope; NULL = the whole level
		- position_category_lookup_value_id -- FK LookupValue (POSITION_CATEGORY) nullable -- HR lookup: who takes part
		- plan_state_lookup_value_id       -- FK LookupValue (INCENTIVE_PLAN_STATE)
		- payout_model_lookup_value_id     -- FK LookupValue (INCENTIVE_PAYOUT_MODEL)
		- funding_lookup_value_id          -- FK LookupValue (INCENTIVE_FUNDING)
		- reward_kind_lookup_value_id      -- FK LookupValue (INCENTIVE_REWARD_KIND)
		- payout_frequency_lookup_value_id -- FK LookupValue (PERFORMANCE_PERIOD_TYPE) -- how often it pays
		- pool_percent_of_base             -- numeric(6,2) nullable -- award at target as a % of base pay
		- bonus_scheme_id                  -- FK BonusScheme nullable -- HR scheme: base, proration, payroll route
		- gate_measure_id                  -- FK Measure nullable -- hurdle: nothing pays unless this measure is met
		- gate_target_value                -- numeric(18,4) nullable -- the value the gate measure must reach
		- review_due_date                  -- date nullable -- when the plan owner reviews the plan design
		- user_id
		- state
		-- PMS never re-implements base, proration or eligibility: they come from the HR BonusScheme
		> examples:
			| id | code           | ent | level      | payout         | funding     | pool  | gate      | plan_state |
			| -- | -------------- | --- | ---------- | -------------- | ----------- | ----- | --------- | ---------- |
			| 1  | INC-FY27-MGMT  | 3   | INDIVIDUAL | tiered         | budgeted    | 15.00 | F03 (ROE) | active     |
			| 2  | INC-FY27-STORE | 7   | TEAM       | linear         | self_funded | 5.00  | --        | active     |
			| 3  | INC-FY27-ALL   | 3   | CORPORATE  | all_or_nothing | budgeted    | 10.00 | --        | approved   |
			| 4  | INC-FY27-OTD   | 9   | CORPORATE  | all_or_nothing | budgeted    | --    | --        | active     |
			| 5  | INC-FY28-MGMT  | 3   | INDIVIDUAL | tiered         | budgeted    | 15.00 | F03 (ROE) | draft      |

	### IncentivePlanMeasure [LINE] -- one measure that pays inside a plan: its weight and what each tier pays
		- id
		- uuid
		- tenant_id
		- entity_id
		- incentive_plan_id                -- FK IncentivePlan -- the plan
		- measure_id                       -- FK Measure nullable -- NULL = the whole scorecard score (one line of 100)
		- perspective_id                   -- FK Perspective nullable -- the perspective the line pays for
		- weight_percent                   -- numeric(5,2) -- share of the plan; the lines sum to 100
		- threshold_payout_percent         -- numeric(6,2) nullable -- % of the opportunity paid at threshold (e.g. 50)
		- target_payout_percent            -- numeric(6,2) -- % paid at target (normally 100)
		- stretch_payout_percent           -- numeric(6,2) nullable -- % paid at stretch (e.g. 150)
		- flat_amount                      -- numeric(15,4) nullable -- fixed award instead of a percentage
		- points                           -- integer nullable -- non-cash points paid at target
		- state
		-- threshold, target and stretch VALUES come from the participant's ScorecardMeasure; this line only prices them
		-- keep a plan to a few lines: seven or fewer, often one per perspective
		> examples:
			| id | plan | measure | perspective      | weight | threshold | target | stretch | flat     | points |
			| -- | ---- | ------- | ---------------- | ------ | --------- | ------ | ------- | -------- | ------ |
			| 1  | 1    | F03     | FINANCE          | 40.00  | 50.00     | 100.00 | 150.00  | --       | --     |
			| 2  | 1    | C02     | CUSTOMER         | 20.00  | 50.00     | 100.00 | 150.00  | --       | --     |
			| 3  | 1    | IP07    | INTERNAL_PROCESS | 20.00  | 50.00     | 100.00 | 150.00  | --       | --     |
			| 4  | 1    | LG02    | LEARNING_GROWTH  | 20.00  | 50.00     | 100.00 | 150.00  | --       | --     |
			| 5  | 4    | IP11    | INTERNAL_PROCESS | 100.00 | --        | 100.00 | --      | 650.0000 | --     |

	### IncentiveAward [DIST] -- one participant's computed award for one payout window
		- id
		- uuid
		- tenant_id
		- entity_id                        -- FK Entity -- cost centre charged
		- incentive_plan_id                -- FK IncentivePlan -- the plan
		- employee_id                      -- XFK Employee -- the participant
		- window_start                     -- date -- first day of the payout window
		- window_end                       -- date -- last day of the payout window
		- scorecard_id                     -- FK Scorecard nullable -- the scorecard the figures were read from
		- gate_met                         -- bool nullable -- true = the plan gate was met; NULL = the plan has no gate
		- payout_percent                   -- numeric(7,2) -- weighted result of the plan lines, frozen
		- base_amount                      -- numeric(15,4) nullable -- the base pay it applies to, frozen
		- award_amount                     -- numeric(15,4) nullable -- the cash award
		- currency_id                      -- XFK Currency nullable -- currency of the amounts
		- points                           -- integer nullable -- points awarded
		- award_state_lookup_value_id      -- FK LookupValue (INCENTIVE_AWARD_STATE)
		- employee_bonus_id                -- FK EmployeeBonus nullable -- the HR payroll document that pays it
		- recognition_id                   -- FK Recognition nullable  [FOLLOW-UP MIGRATION] -- HR document for points
		- approved_by_employee_id          -- XFK Employee nullable -- who approved the award
		- user_id
		- state
		-- UNIQUE (incentive_plan_id, employee_id, window_start)
		-- cash settles through HR EmployeeBonus, or, with no BonusScheme, an HR PayrollInput with
		-- source_type 'IncentiveAward' (that value must be added to the PayrollInput source_type list)
		-- the award can be 0 when every plan line is below its threshold, even with the gate met
		> examples:
			| id | plan | emp | from       | payout_% | base        | award      | points | award_state | bonus |
			| -- | ---- | --- | ---------- | -------- | ----------- | ---------- | ------ | ----------- | ----- |
			| 1  | 1    | 44  | 2026-07-08 | 112.50   | 420000.0000 | 70875.0000 | --     | settled     | 61    |
			| 2  | 1    | 7   | 2026-07-08 | 95.00    | 168000.0000 | 23940.0000 | --     | settled     | 62    |
			| 3  | 2    | 14  | 2026-07-08 | 80.00    | 19500.0000  | 780.0000   | 40     | approved    | --    |
			| 4  | 4    | 31  | 2026-08-07 | 100.00   | --          | 650.0000   | --     | computed    | --    |
			| 5  | 1    | 22  | 2026-07-08 | 0.00     | 144000.0000 | 0.0000     | --     | forfeited   | --    |

	### PerformanceImprovementPlan [DIST] -- a plan that answers an evaluation: self-development or remedial
		- id
		- uuid
		- code                             -- from DocumentSequence (PIP-2018EC-0012)
		- employee_id                      -- XFK Employee -- the person on the plan
		- tenant_id
		- entity_id
		- plan_type_lookup_value_id        -- FK LookupValue (IMPROVEMENT_PLAN_TYPE)
		- appraisal_id                     -- FK Appraisal nullable -- the evaluation that triggered it
		- performance_period_id            -- FK PerformancePeriod nullable -- the period it runs in
		- plan_state_lookup_value_id       -- FK LookupValue (IMPROVEMENT_PLAN_STATE)
		- supervisor_employee_id           -- XFK Employee -- plan owner and coach
		- start_date                       -- date -- first day of the plan
		- end_date                         -- date -- planned last day
		- extended_to_date                 -- date nullable -- new end date when the plan is extended
		- objectives                       -- jsonb -- what is expected, in summary
		- outcome_summary                  -- jsonb nullable -- how the plan ended
		- closed_at                        -- timestamp nullable -- when it closed (escalation rules check for it)
		- workflow_id                      -- XFK Workflow nullable -- approval instance
		- user_id
		- state
		-- a closed remedial plan is what PerformanceConsequenceRule.requires_prior_capacity_building checks for
		-- this plan answers an evaluation; the career plan (target position, mentor) is HR DevelopmentPlan
		> examples:
			| id | code            | emp | plan_type        | appr | plan_state | sup | end        | extended_to |
			| -- | --------------- | --- | ---------------- | ---- | ---------- | --- | ---------- | ----------- |
			| 12 | PIP-2018EC-0012 | 205 | remedial         | 143  | draft      | 202 | 2027-04-25 | --          |
			| 13 | PIP-2018EC-0013 | 204 | self_development | 142  | active     | 202 | 2027-07-07 | --          |
			| 6  | PIP-2026-0006   | 31  | remedial         | 104  | active     | 44  | 2026-10-15 | --          |
			| 7  | PIP-2026-0007   | 15  | remedial         | --   | passed     | 7   | 2026-06-01 | --          |
			| 8  | PIP-2025-0008   | 18  | remedial         | --   | failed     | 7   | 2026-01-01 | 2026-02-01  |

	### PerformanceImprovementPlanAction [LINE] -- one way to close a gap: one method, one party, own dates and state
		- id
		- uuid
		- tenant_id
		- entity_id
		- performance_improvement_plan_id  -- FK PerformanceImprovementPlan -- the plan
		- performance_finding_id           -- FK PerformanceFinding nullable -- the gap it answers
		- scorecard_measure_id             -- FK ScorecardMeasure nullable -- the scorecard measure it develops
		- action_state_lookup_value_id     -- FK LookupValue (IMPROVEMENT_PLAN_ACTION_STATE)
		- title                            -- jsonb nullable -- the gap in words, only when there is no finding
		- method                           -- jsonb nullable -- how the gap is filled: course, coaching, rotation ...
		- responsible_lookup_value_id      -- FK LookupValue (IMPROVEMENT_RESPONSIBLE) -- one party per row
		- success_criteria                 -- jsonb nullable -- measurable target
		- start_date                       -- date -- first month of the action; defaults to the plan's start_date
		- due_date                         -- date -- last month of the action
		- training_need_id                 -- FK TrainingNeed nullable  [FOLLOW-UP MIGRATION] -- training to be provided
		- review_note                      -- jsonb nullable -- result of the review
		- reviewed_at                      -- timestamp nullable -- when it was reviewed
		- order                            -- integer -- display order
		- support_needed                   -- jsonb nullable -- support the person needs to reach the target
		- state
		-- performance_finding_id is required when the plan type is self_development
		-- a second party on the same gap is a second row with its own method
		> examples:
			| id | plan | finding | action_state | method                          | who         | due        | need |
			| -- | ---- | ------- | ------------ | ------------------------------- | ----------- | ---------- | ---- |
			| 71 | 12   | 4       | pending      | Fixed Friday slot + checklist   | supervisor  | 2027-02-28 | --   |
			| 72 | 12   | 5       | pending      | Customer-handling course        | institution | 2027-03-31 | 41   |
			| 73 | 13   | 2       | in_progress  | Self-study of the regulation    | self        | 2027-03-15 | --   |
			| 74 | 13   | 2       | pending      | Team clinic every second Friday | team        | 2027-03-15 | --   |
			| 61 | 6    | --      | in_progress  | Coaching with supervisor        | supervisor  | 2026-08-15 | --   |

	### AppraisalAppeal [DIST] -- one stage of a complaint against an evaluation result: supervisor, committee, tribunal
		- id
		- uuid
		- code                             -- from DocumentSequence (APL-2018EC-0003)
		- tenant_id
		- entity_id
		- appraisal_id                     -- FK Appraisal nullable -- the contested evaluation; NULL for a team appeal
		- scorecard_evaluation_id          -- FK ScorecardEvaluation nullable -- the contested team result
		- consulted_employee_id            -- XFK Employee nullable -- the supervisor consulted before the ruling
		- notified_supervisor_at           -- timestamp nullable -- when the decision was sent to the original evaluator
		- appraisal_component_id           -- FK AppraisalComponent nullable -- the contested part, if not the whole
		- employee_id                      -- XFK Employee nullable -- the appellant; NULL when a team appeals
		- appellant_performance_team_id    -- FK PerformanceTeam nullable -- the team that appeals a team result
		- stage_lookup_value_id            -- FK LookupValue (APPEAL_STAGE)
		- previous_appeal_id               -- FK self nullable -- the earlier stage this one escalates
		- appeal_state_lookup_value_id     -- FK LookupValue (APPEAL_STATE)
		- grounds                          -- jsonb -- what is contested and why
		- submitted_at                     -- timestamp -- when the appeal was filed
		- decision_due_date                -- date nullable -- submitted_at + AppealStageRule.decision_due_days
		- decided_by_employee_id           -- XFK Employee nullable -- who decides at this stage
		- grievance_case_id                -- FK GrievanceCase nullable -- the HR grievance case that handles stage 2
		- external_reference               -- text nullable -- tribunal file number (stage 3)
		- decision                         -- jsonb nullable -- the ruling
		- decided_at                       -- timestamp nullable -- when it was decided
		- revised_total_score              -- numeric(6,2) nullable -- the new score when upheld or partially upheld
		- user_id
		- state
		-- CHECK (database): num_nonnulls(appraisal_id, scorecard_evaluation_id) = 1
		-- CHECK (database): num_nonnulls(employee_id, appellant_performance_team_id) = 1, and a team appellant
		--   only with scorecard_evaluation_id
		-- stages follow the framework's AppealStageRule rows; a stage filed outside its window is refused;
		-- the last stage is final
		-- only an evaluation result may be contested; weekly and monthly scores are fixed in their own approval
		-- the decider: the immediate supervisor at stage supervisor, the official above the evaluator at
		-- next_level_head
		-- applying revised_total_score re-bands the Appraisal and re-runs the calibration lines
		-- evidence attaches via DocumentAttachment ('HR:AppraisalAppeal')
		> examples:
			| id | code            | appr | emp | stage               | prev | appeal_state | grievance | revised |
			| -- | --------------- | ---- | --- | ------------------- | ---- | ------------ | --------- | ------- |
			| 3  | APL-2018EC-0003 | 143  | 205 | supervisor          | --   | escalated    | --        | --      |
			| 4  | APL-2018EC-0004 | 143  | 205 | grievance_committee | 3    | under_review | 19        | --      |
			| 5  | APL-2017EC-0002 | 97   | 209 | supervisor          | --   | upheld       | --        | 67.50   |
			| 6  | APL-FY26-0001   | 104  | 31  | supervisor          | --   | rejected     | --        | --      |
			| 7  | APL-2017EC-0005 | 99   | 210 | external_tribunal   | 8    | submitted    | --        | --      |


#14.10 Compliance, interoperability and migration

	-- Proves the performance system is really run, hands results to the systems that act on them,
	-- and brings spreadsheet history in.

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
