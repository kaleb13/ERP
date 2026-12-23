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
