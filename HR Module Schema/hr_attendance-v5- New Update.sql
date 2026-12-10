
#7. HR -- Attendance and time   ***** REVISED -- v4 section 7 replaced in full

	-- ENGINE CONTRACT -- the five rules the calculation service must honour.
	-- They are schema-visible promises, not implementation notes:
	--   (1) IDEMPOTENT. Recalculating a date any number of times yields one
	--       identical AttendanceDay. The service is driven by
	--       (employee_id, date), never by a punch count.
	--   (2) A DAY IS ALWAYS WRITTEN. A missing OUT punch, a punch outside every
	--       window, no punches at all, no roster row -- each still produces an
	--       AttendanceDay carrying the right day_type, status and flags, plus an
	--       AttendanceException. Refusing to write the day leaves the employee
	--       with nothing to regularize, which is the defect this revision fixes.
	--   (3) POLICY IS RESOLVED ONCE, THEN STAMPED. attendance_policy_id and the
	--       *_applied_minutes columns record the inputs actually used, so the
	--       row explains itself years later even after the policy changes.
	--   (4) THE LOG IS APPEND-ONLY. A correction never edits a punch: approving
	--       an AttendanceException mints manual AttendanceLog rows and points at
	--       them. UPDATE on AttendanceLog is legal only on its void columns.
	--   (5) LOCKED IS FINAL. is_locked = true (set when the PayrollPeriod locks)
	--       makes the day immutable; a later finding is an adjustment in the
	--       NEXT period, never a retroactive rewrite.
	-- SWEEP -- two triggers keep days current: a near-real-time recalculation on
	-- each ingested punch, and a nightly sweep over every employee x date in the
	-- open period (the only thing that can discover a day with NO punches and
	-- stamp it absent). Both run through the same service.

	## lookups first used in this section
		- ATTENDANCE_DEVICE_TYPE      : biometric_fingerprint | biometric_face | rfid_card | mobile_gps | web_portal
		- ATTENDANCE_DEVICE_STATE     : online | offline | faulty | decommissioned                                   -- new2
		- ATTENDANCE_DEVICE_SYNC_MODE : push | pull | manual                                                         -- new2
		- DEVICE_CREDENTIAL_TYPE      : rfid_card | fingerprint_template | face_template | pin
		- ATTENDANCE_LOG_DIRECTION    : in | out
		- ATTENDANCE_LOG_SOURCE       : device | mobile | web | manual
		- ATTENDANCE_POLICY_SCOPE     : entity | organization_unit | job_position | job_grade | employment_type | employee   -- new2
		- ATTENDANCE_ROUNDING_MODE    : none | nearest | up | down                                                   -- new2
		- ATTENDANCE_BREAK_MODE       : punched | auto_deduct | none                                                 -- new2
		- ATTENDANCE_EARLY_START_MODE : clamp_to_schedule | pay_if_approved | pay_from_punch                         -- new2
		- ATTENDANCE_DAY_STATUS       : present | absent | late | early_leave | half_day | on_leave | holiday | weekend | rest_day | unscheduled_work | not_scheduled
		- ATTENDANCE_EXCEPTION_STATE  : open | pending_review | justified | rejected | regularized | escalated | cancelled
		- ATTENDANCE_EXCEPTION_TYPE   : missed_punch | late_arrival | early_departure | unscheduled_absence | device_mismatch | punch_outside_window | duplicate_punch | unscheduled_work | no_roster
		- ATTENDANCE_EXCEPTION_SOURCE : system | employee | supervisor                                               -- new2
		- OVERTIME_COMPENSATION       : paid | compensatory_leave
		- OVERTIME_REQUEST_STATE      : draft | pending | approved | rejected | cancelled
		- OVERTIME_TYPE               : normal_day | night | weekend | public_holiday
		- UNMATCHED_PUNCH_REASON      : unknown_credential | revoked_credential | credential_not_yet_active | device_not_registered | employee_inactive | clock_drift_quarantine | malformed_payload   -- new2
		- UNMATCHED_PUNCH_STATE       : open | resolved | discarded   -- new2
		- WORKING_TIME_BREACH_TYPE    : daily_rest | weekly_rest | weekly_hours | consecutive_days | minimum_break | overtime_daily_cap | overtime_weekly_cap | overtime_annual_cap   -- new2
		- WORKING_TIME_BREACH_STATE   : open | acknowledged | resolved | waived                                      -- new2
		- ATTENDANCE_TRIGGER_STATE    : none | warning_due | escalated | actioned                                    -- new2
		-- reused without redeclaration: CALENDAR_DAY_TYPE (s.4: working | weekend | holiday | half_day),
		-- EMPLOYMENT_TYPE (s.1.3), STATUTORY_CONFIG_UNIT (s.8, for the breach measure unit)


 ##7.1 Policy -- the settings layer v4 had no home for   ***** new2

	### AttendancePolicy [REF] -- new2 -- one effective-dated rulebook: tolerance, rounding, breaks, overtime thresholds and statutory guards; the Shift says WHEN work happens, the policy says HOW time is judged
		- id                      -- primary key
		- uuid                    -- public identifier used in URLs and APIs
		- code                    -- human-readable business code (POL-OFFICE, POL-FACTORY) -- UNIQUE (entity_id, code, effective_from)
		- name                    -- jsonb (localized) -- { en: "Factory shift crew", am: "..." }; what HR picks from a dropdown
		- description             -- jsonb (localized) nullable -- why this policy exists; shown as help text on the assignment screen
		- entity_id               -- FK Entity nullable -- owning entity; NULL = platform template, cloned per entity like document sequences
		- work_calendar_id        -- FK WorkCalendar nullable -- calendar the policy assumes when the employee's assignment names none; source of weekends, holidays and planned hours
		- rounding_mode_lookup_value_id -- FK LookupValue (ATTENDANCE_ROUNDING_MODE: none | nearest | up | down) -- how worked time is rounded; 'none' = exact minutes (EU practice), 'nearest' + 15 = the FLSA quarter-hour rule
		- rounding_interval_minutes -- integer default 0 -- rounding grain in minutes (0 | 1 | 5 | 6 | 15); ignored when rounding_mode = none
		- grace_in_minutes          -- integer -- LATENESS TOLERANCE ONLY: minutes late that are forgiven before a day is flagged. It does not decide how early a punch may arrive -- that is early_punch_window_minutes
		- grace_out_minutes         -- integer -- early-leave tolerance in minutes before a day is flagged early_leave
		- shift_grace_overrides_policy -- bool default true -- true = a Shift's own grace wins where it is set; false = this policy's tolerance is enforced group-wide regardless of shift
		- early_punch_window_minutes -- integer default 60  -- new2 -- how long BEFORE shift start a punch still belongs to this shift, making the punch window [shift start - this, shift end + grace_out_minutes]. Independent of grace_in_minutes, so a shift with zero lateness tolerance can still let the crew badge in early; a punch before it raises punch_outside_window
		- early_start_mode_lookup_value_id -- FK LookupValue (ATTENDANCE_EARLY_START_MODE: clamp_to_schedule | pay_if_approved | pay_from_punch)  -- new2 -- what an early arrival is worth. clamp_to_schedule = the day starts at shift start and the early minutes are recorded but unpaid (default); pay_if_approved = they surface as unapproved overtime and pay once an OvertimeRequest covers them, as staying late already does; pay_from_punch = counted from the punch
		- dedup_window_seconds    -- integer default 60 -- a second punch in the SAME direction inside this window is stamped is_duplicate and never paired (finger pressed twice, card tapped twice)
		- min_minutes_for_present -- integer -- worked minutes below this can never yield day_status = present
		- half_day_max_minutes    -- integer -- worked above absent_max_minutes but at or below this => half_day
		- break_mode_lookup_value_id -- FK LookupValue (ATTENDANCE_BREAK_MODE: punched | auto_deduct | none) -- how unpaid break is removed from worked time, and therefore HOW MANY PUNCHES A DAY IS EXPECTED TO HAVE: punched = 4 (in, out, in, out), auto_deduct = 2 with a fixed break removed, none = 2 with the break paid. v4 subtracted break_minutes from SCHEDULED while worked time relied on the employee punching out, so an unpunched break was silently paid and could create overtime
		- auto_break_after_minutes 240 -- integer nullable -- auto_deduct only: gross worked above this many minutes triggers the deduction; NULL otherwise
		- auto_break_minutes     30 -- integer nullable -- auto_deduct only: the break length to enforce. NULL = USE THE SHIFT'S break_minutes, which keeps one source of truth for how long a break is; a value here deliberately overrides the shift for this population
		- overtime_requires_approval -- bool default true -- true = detected OT is payable only through an approved OvertimeRequest; false = detection alone makes it payable
		- overtime_daily_threshold_minutes 30 -- integer -- minutes worked in ONE day beyond which the excess is daily overtime (480 = 8h)
		- overtime_weekly_threshold_minutes 160 -- integer -- minutes worked in ONE week beyond which the excess is weekly overtime (2880 = 48h Ethiopian ceiling, 2400 = 40h office); the rollup v4 had no table for
		- overtime_min_block_minutes 120-- integer default 0 -- OT blocks shorter than this are discarded instead of accumulated (stops 2-minute spillovers becoming pay)
		- overtime_daily_max_minutes -- integer nullable -- operational ceiling on OT per day; NULL = uncapped. The LEGAL cap stays StatutoryRule data
		- overtime_weekly_max_minutes -- integer nullable -- operational ceiling on OT per week; NULL = uncapped
		- overtime_annual_max_minutes -- integer nullable -- operational ceiling on OT per year; NULL = uncapped
		- night_hours_from        -- time nullable -- start of the night-rate window, used when the Shift leaves its own night_hours_from NULL
		- night_hours_to          -- time nullable -- end of the night-rate window, same fallback role
		- min_daily_rest_minutes  -- integer nullable -- minimum rest between two consecutive shifts (660 = 11h, EU Directive 2003/88/EC); a shortfall raises a WorkingTimeBreach of type daily_rest
		- min_weekly_rest_minutes -- integer nullable -- minimum uninterrupted weekly rest (1440 = 24h); shortfall raises weekly_rest
		- max_consecutive_work_days -- integer nullable -- longest run of worked days allowed (6); exceeded raises consecutive_days
		- max_weekly_minutes      -- integer nullable -- hard weekly ceiling, distinct from the OT threshold: crossing the threshold costs money, crossing this breaks the law
		- correction_window_days -- integer -- how many days back an employee may still raise an AttendanceException against a day
		- max_corrections_per_month -- integer nullable -- cap on employee-raised corrections per month; NULL = unlimited
		- exception_sla_hours 4   -- integer nullable -- hours an exception may sit unreviewed before it escalates to the next approver
		- auto_absent_after_hours 4 -- integer -- hours after shift end before the nightly sweep stamps an unpunched day absent (gives late device syncs time to arrive)
		- deduct_unpaid_absence   -- bool -- true = AttendanceDay.absence_minutes feeds a PayrollInput absence_deduction
		- deduct_late_minutes     -- bool -- true = late_minutes feed a deduction; set only where labour law permits docking for lateness
		- allow_manual_punch      -- bool -- true = HR/supervisors may key punches for employees under this policy
		- manual_punch_requires_reason -- bool -- true = AttendanceLog.manual_reason is mandatory on a manual punch
		- geo_fence_required      -- bool -- true = a mobile punch outside the fence raises device_mismatch instead of being paired
		- geo_fence_radius_m      -- integer nullable -- default fence radius in metres; AttendanceDevice.geo_fence overrides it per device
		- effective_from          -- date -- first date this rulebook governs
		- effective_to            -- date nullable -- last date it governs; NULL = current
		- status_lookup_value_id  -- FK LookupValue (core governance: pending | acceptForAll | acceptForThis | reject) -- catalogue governance, as on every [REF] table
		- user_id                 -- FK User -- who created the row
		- state                   -- active / inactive
		  -- note: UNIQUE (entity_id, code, effective_from). A rule change is a NEW row, never an edit: a closed
		  -- period must stay recomputable under the policy that was in force on its dates.
		> examples:
			| id | code         | name (en)            | entity_id | rounding   | interval | grace_in | break_mode  | ot_daily | ot_weekly | correction_window | effective_from | state  |
			| -- | ------------ | -------------------- | --------- | ---------- | -------- | -------- | ----------- | -------- | --------- | ----------------- | -------------- | ------ |
			| 1  | POL-DEFAULT  | Platform default     | --        | none       | 0        | 5        | punched     | 480      | 2880      | 7                 | 2026-01-01     | active |
			| 2  | POL-OFFICE   | Head office staff    | 3         | nearest    | 15       | 10       | auto_deduct | 480      | 2400      | 14                | 2026-07-08     | active |
			| 3  | POL-FACTORY  | Factory shift crew   | 7         | none       | 0        | 0        | punched     | 480      | 2880      | 3                 | 2026-07-08     | active |
			| 4  | POL-HOTEL    | Hotel operations     | 9         | none       | 0        | 5        | punched     | 480      | 2880      | 7                 | 2026-07-08     | active |
			| 5  | POL-FIELD    | Field / mobile staff | 3         | nearest    | 15       | 15       | none        | 480      | 2880      | 14                | 2026-07-08     | active |

	### AttendancePolicyAssignment [DIST] -- new2 -- one row per binding of a policy to a scope; the resolution hierarchy that lets one tenant run strict factory rules and lenient office rules at once
		- id                      -- primary key
		- uuid                    -- public identifier used in URLs and APIs
		- attendance_policy_id    -- FK AttendancePolicy -- the rulebook being bound to a population
		- tenant_id               -- FK Entity (tenant root) -- NOT NULL, indexed; stamped by ModelTrait, never from a payload
		- entity_id               -- FK Entity -- the entity that owns the binding (where it is administered)
		- scope_lookup_value_id   -- FK LookupValue (ATTENDANCE_POLICY_SCOPE: entity | organization_unit | job_position | job_grade | employment_type | employee) -- WHICH KIND of population this row targets; it decides which of the six target columns below is filled
		- scoped_entity_id        -- FK Entity nullable -- the targeted entity; filled only when scope = entity
		- organization_unit_id    -- FK OrganizationUnit nullable -- the targeted unit; filled only when scope = organization_unit, and inherited by every descendant unit
		- job_position_id         -- FK JobPosition nullable -- the targeted seat; filled only when scope = job_position
		- job_grade_id            -- FK JobGrade nullable -- the targeted pay grade; filled only when scope = job_grade
		- employment_type_lookup_value_id -- FK LookupValue (EMPLOYMENT_TYPE: permanent | contract | temporary | probation | part_time | intern | consultant) nullable -- the targeted employment class; filled only when scope = employment_type
		- employee_id             -- FK Employee nullable -- the targeted individual; filled only when scope = employee (the flexi-time or attendance-exempt person)
		- is_attendance_exempt    -- bool default false -- true = exempt / managerial staff: days are still written (presence only), but late, early-leave and absence are never flagged and no deduction is produced
		- priority                -- integer -- tie-break between two bindings of the SAME scope class; lower number wins
		- effective_from          -- date -- first date the binding applies
		- effective_to            -- date nullable -- last date it applies; NULL = open-ended
		- user_id                 -- FK User -- who created the row
		- state                   -- active / inactive
		> examples:
			| id | attendance_policy_id | scope             | target               | is_attendance_exempt | priority | effective_from | state  |
			| -- | -------------------- | ----------------- | -------------------- | -------------------- | -------- | -------------- | ------ |
			| 1  | 1 (POL-DEFAULT)      | entity            | 3 (HQ)               | false                | 100      | 2026-07-08     | active |
			| 2  | 2 (POL-OFFICE)       | organization_unit | 14 (Finance Dept)    | false                | 50       | 2026-07-08     | active |
			| 3  | 3 (POL-FACTORY)      | employment_type   | permanent            | false                | 50       | 2026-07-08     | active |
			| 4  | 5 (POL-FIELD)        | job_position      | 61 (Field Auditor)   | false                | 20       | 2026-07-08     | active |
			| 5  | 2 (POL-OFFICE)       | employee          | 7 (Head of Finance)  | true                 | 10       | 2026-07-08     | active |

 ##7.2 Capture -- devices, credentials and the raw punch stream

	### AttendanceDevice [DIST] -- one row per punch source (physical or virtual) registered at a location
		- id                      -- primary key
		- uuid                    -- public identifier used in URLs and APIs
		- code                    -- human-readable business code (DEV-BOLE-01) -- UNIQUE (entity_id, code)
		- name                    -- jsonb (localized) -- what the device is called on screen ("Bole Fingerprint")
		- tenant_id               -- FK Entity (tenant root) -- NOT NULL, indexed; stamped by ModelTrait, never from a payload  -- new
		- entity_id               -- FK Entity -- location the device serves; every punch it produces inherits this entity
		- device_type_lookup_value_id -- FK LookupValue (ATTENDANCE_DEVICE_TYPE: biometric_fingerprint | biometric_face | rfid_card | mobile_gps | web_portal) -- the capture technology
		- device_state_lookup_value_id -- FK LookupValue (ATTENDANCE_DEVICE_STATE: online | offline | faulty | decommissioned)  -- new2 -- OPERATIONAL health; a silent device is an attendance outage. `state` below stays the row's active flag
		- sync_mode_lookup_value_id -- FK LookupValue (ATTENDANCE_DEVICE_SYNC_MODE: push | pull | manual)  -- new2 -- how punches reach us: push = device posts to a webhook, pull = worker drains the device buffer, manual = CSV import
		- serial_number           -- text nullable -- manufacturer serial, for asset tracking and support calls
		- ip_address              -- text nullable -- LAN address the pull worker connects to
		- timezone                -- text nullable  -- new2 -- device-local IANA zone used to normalize its timestamps; NULL = fall back to the resolved policy's timezone
		- firmware_version        -- text nullable  -- new2 -- firmware string; punch-format bugs are firmware-specific
		- geo_fence               -- jsonb nullable -- { lat, lng, radius_m }: the allowed punch area for mobile_gps devices; overrides the policy radius
		- last_seen_at            -- timestamp nullable -- last heartbeat received; proves the device is alive even with no punches
		- last_sync_at            -- timestamp nullable  -- new2 -- last SUCCESSFUL drain or push, which a bare heartbeat does not prove
		- clock_drift_seconds   30  -- integer nullable  -- new2 -- measured device-vs-server skew; punches arriving with drift beyond tolerance are quarantined rather than paired
		- is_system               -- bool -- platform-seeded row
		- user_id                 -- FK User -- who registered the device
		- state                   -- active / inactive
		> examples:
			| id | code        | name (en)          | entity_id | device_type           | device_state | sync_mode | last_sync_at         | drift_s | state  |
			| -- | ----------- | ------------------ | --------- | --------------------- | ------------ | --------- | -------------------- | ------- | ------ |
			| 1  | DEV-HQ-01   | HQ Lobby Face      | 3         | biometric_face        | online       | push      | 2026-07-30T17:02:11Z | 2       | active |
			| 2  | DEV-BOLE-01 | Bole Fingerprint   | 7         | biometric_fingerprint | online       | pull      | 2026-07-30T22:31:04Z | -4      | active |
			| 3  | DEV-BDR-01  | Bahir Dar Card     | 9         | rfid_card             | faulty       | pull      | 2026-07-29T18:10:40Z | 310     | active |
			| 4  | DEV-MOB-01  | Field Mobile Punch | 3         | mobile_gps            | online       | push      | 2026-07-30T16:55:00Z | 0       | active |
			| 5  | DEV-PZA-01  | Piazza Web Portal  | 12        | web_portal            | online       | push      | 2026-07-30T20:00:12Z | 0       | active |

	### EmployeeDeviceEnrollment [DIST] -- one row per device credential held by an employee; raw biometric templates stay on the device, never here
		- id                      -- primary key
		- uuid                    -- public identifier used in URLs and APIs
		- tenant_id               -- FK Entity (tenant root) -- NOT NULL, indexed; stamped by ModelTrait, never from a payload  -- new
		- entity_id               -- FK Entity -- owning tenant/branch
		- employee_id             -- FK Employee -- the credential holder; this is the column that turns a punch into a person
		- attendance_device_id    -- FK AttendanceDevice nullable -- device the credential works on; NULL = valid on every device of the entity (roaming card)
		- credential_type_lookup_value_id -- FK LookupValue (DEVICE_CREDENTIAL_TYPE: rfid_card | fingerprint_template | face_template | pin) -- what kind of credential it is
		- credential_ref          -- text -- device-side user id / card serial / template slot; the token the device actually sends -- UNIQUE (attendance_device_id, credential_type_lookup_value_id, credential_ref)
		- enrolled_at             -- timestamp -- when the credential was registered in Haleta
		- enrolled_by_employee_id -- FK Employee nullable -- who registered it; NULL = self-enrolled at the device
		- revoked_at              -- timestamp nullable -- when it was withdrawn (lost card, separation); a revoked credential must stop resolving immediately
		- pushed_to_device_at     -- timestamp nullable  -- new2 -- when the device confirmed the credential; it is unusable before this
		- removed_from_device_at  -- timestamp nullable  -- new2 -- when the device confirmed deletion; closes the separation loop, since a revoked card still sitting on a device is an open security hole
		- sync_error              -- jsonb nullable  -- new2 -- last push/delete failure, so a stuck enrollment is visible instead of silent
		- state                   -- active / inactive
		> examples:
			| id | employee_id | attendance_device_id | credential_type      | credential_ref | enrolled_at          | revoked_at           | removed_from_device_at | state  |
			| -- | ----------- | -------------------- | -------------------- | -------------- | -------------------- | -------------------- | ---------------------- | ------ |
			| 1  | 14          | 2 (DEV-BOLE-01)      | fingerprint_template | 00214          | 2024-06-02T08:00:00Z | --                   | --                     | active |
			| 2  | 14          | --                   | rfid_card            | 04A6-77-BC21   | 2024-06-02T08:05:00Z | --                   | --                     | active |
			| 3  | 22          | 1 (DEV-HQ-01)        | face_template        | 00022          | 2021-09-16T09:00:00Z | --                   | --                     | active |
			| 4  | 31          | 3 (DEV-BDR-01)       | fingerprint_template | 00318          | 2025-02-18T08:30:00Z | --                   | --                     | active |
			| 5  | 15          | --                   | rfid_card            | 04A6-77-90FF   | 2024-01-10T08:00:00Z | 2026-05-30T17:00:00Z | 2026-05-31T09:12:00Z   | active |

	### AttendanceLog [DIST] -- one row per raw punch; append-only stream (corrections arrive as NEW manual rows minted by an approved AttendanceException)
		- id                      -- primary key
		- uuid                    -- public identifier used in URLs and APIs
		- tenant_id               -- FK Entity (tenant root) -- NOT NULL, indexed; stamped by ModelTrait, never from a payload  -- new
		- entity_id               -- FK Entity -- where the punch happened; inherited from the device, or chosen on a manual entry
		- employee_id             -- FK Employee -- who punched, after credential resolution
		- attendance_device_id    -- FK AttendanceDevice nullable -- the source device; NULL for manual entries
		- direction_lookup_value_id -- FK LookupValue (ATTENDANCE_LOG_DIRECTION: in | out) -- whether this punch opens or closes a work interval
		- source_lookup_value_id  -- FK LookupValue (ATTENDANCE_LOG_SOURCE: device | mobile | web | manual) -- the channel; 'manual' always carries entered_by_user_id
		- punched_at       	  -- timestamp nullable -- the timestamp exactly as the device reported it, before normalization; the only way to audit a timezone or drift bug
		- clock_skew_seconds      -- integer nullable  -- new2 -- device drift measured at ingestion time
		- natural_key             -- text -- idempotency key: hash of (attendance_device_id, credential_ref, device_punched_at, direction) -- UNIQUE (attendance_device_id, natural_key)  -- new2 -- re-draining a buffer or replaying a webhook can no longer double-count; v4 relied on uuid, which a retry regenerates
		- credential_ref          -- text nullable  -- new2 -- the raw credential token as sent, kept even when enrollment resolution fails
		- geo_point               -- jsonb nullable -- { lat, lng } captured with a mobile punch
		- is_inside_geo_fence     -- bool nullable  -- new2 -- fence evaluation result; NULL = not evaluated (no fence configured), false raises device_mismatch
		- raw_payload             -- jsonb nullable -- the device message verbatim; the forensic record when a format changes
		- entered_by_user_id      -- FK User nullable -- who keyed a manual punch
		- manual_reason           -- jsonb nullable  -- new2 -- why the punch was keyed; required when the policy sets manual_punch_requires_reason
		- is_duplicate            -- bool default false  -- new2 -- same direction inside the policy's dedup_window_seconds; kept for audit, excluded from pairing
		- voided_at               -- timestamp nullable  -- new2 -- when the punch was neutralized
		- voided_by_user_id       -- FK User nullable  -- new2 -- who voided it
		- void_reason             -- jsonb nullable  -- new2 -- why it was voided; a void is a decision and must be explainable
		- state                   -- active / inactive; inactive = voided duplicate

		> examples:
			| id     | employee_id | entity_id | device_id | enrollment_id | direction | source | punched_at           | is_duplicate | state  |
			| ------ | ----------- | --------- | --------- | ------------- | --------- | ------ | -------------------- | ------------ | ------ |
			| 700301 | 14          | 7         | 2         | 1             | in        | device | 2026-07-27T03:58:21Z | false        | active |
			| 700302 | 14          | 7         | 2         | 1             | out       | device | 2026-07-27T12:04:10Z | false        | active |
			| 700303 | 7           | 3         | 1         | 3             | in        | device | 2026-07-27T05:31:44Z | false        | active |
			| 700304 | 7           | 3         | 1         | 3             | in        | device | 2026-07-27T05:31:48Z | true         | active |
			| 700305 | 31          | 9         | --        | --            | in        | manual | 2026-07-27T05:45:00Z | false        | active |

	### UnmatchedAttendancePunch [DIST] -- new2 -- one row per punch that arrived but matched no employee; a quarantine queue, so an unresolvable punch is neither forced into AttendanceLog nor silently discarded
		- id                      -- primary key
		- uuid                    -- public identifier used in URLs and APIs
		- tenant_id               -- FK Entity (tenant root) -- NOT NULL, indexed; stamped by ModelTrait, never from a payload
		- entity_id               -- FK Entity -- the device's location; with no employee resolved, this is the only scope the row has, and it is what decides whose queue the punch appears in
		- attendance_device_id    -- FK AttendanceDevice nullable -- the source device; NULL when a manual entry or a CSV import failed to resolve
		- credential_ref          -- text -- the raw token the device sent: the thing that matched nothing. The whole reason this row exists
		- credential_type_lookup_value_id -- FK LookupValue (DEVICE_CREDENTIAL_TYPE: rfid_card | fingerprint_template | face_template | pin) nullable -- what the device claimed to have read; NULL when it did not say
		- direction_lookup_value_id -- FK LookupValue (ATTENDANCE_LOG_DIRECTION: in | out) nullable -- NULL on devices that do not report a direction
		- source_lookup_value_id  -- FK LookupValue (ATTENDANCE_LOG_SOURCE: device | mobile | web | manual) -- the channel it arrived on
		- punched_at              -- timestamp -- the punch moment normalized to UTC, exactly as it would have been stored on AttendanceLog
		- device_punched_at       -- timestamp nullable -- the timestamp as the device reported it, before normalization
		- device_timezone         -- text nullable -- zone used for that normalization
		- clock_skew_seconds      -- integer nullable -- device drift measured at ingestion; a whole batch quarantined for drift is recognisable by this column alone
		- natural_key             -- text -- the SAME idempotency hash AttendanceLog uses -- UNIQUE (attendance_device_id, natural_key) -- so a re-drained buffer does not pile up duplicate orphans, and so resolution can check the punch was not already admitted
		- geo_point               -- jsonb nullable -- { lat, lng } for a mobile punch
		- raw_payload             -- jsonb nullable -- the device message verbatim; often the only way to work out what the device meant
		- reason_lookup_value_id  -- FK LookupValue (UNMATCHED_PUNCH_REASON: unknown_credential | revoked_credential | credential_not_yet_active | device_not_registered | employee_inactive | clock_drift_quarantine | malformed_payload) -- WHY resolution failed; this is what tells HR whether to enroll somebody, chase a leaver's card or fix a device
		- resolution_state_lookup_value_id -- FK LookupValue (UNMATCHED_PUNCH_STATE: open | resolved | discarded) -- where the queue item stands
		- resolved_employee_id    -- FK Employee nullable -- who HR decided the punch belonged to
		- resolved_attendance_log_id -- FK AttendanceLog nullable -- the real punch minted on resolution; the quarantine row is kept as its provenance, never deleted
		- resolved_by_user_id     -- FK User nullable -- who resolved or discarded it
		- resolved_at             -- timestamp nullable -- when
		- resolution_note         -- jsonb nullable -- why it was assigned to that employee, or why it was discarded; a discard without a reason is indistinguishable from losing a punch
		- state                   -- active / inactive

		> examples:
			| id   | entity_id | device_id | credential_ref | direction | punched_at           | reason                     | resolution_state | resolved_employee_id | state  |
			| ---- | --------- | --------- | -------------- | --------- | -------------------- | -------------------------- | ---------------- | -------------------- | ------ |
			| 4401 | 7         | 2         | 00227          | in        | 2026-07-27T03:02:11Z | unknown_credential         | resolved         | 58                   | active |
			| 4402 | 3         | 1         | 00022          | out       | 2026-07-27T14:10:00Z | revoked_credential         | open             | --                   | active |
			| 4403 | 9         | 3         | 04A6-77-5521   | in        | 2026-07-27T05:58:40Z | unknown_credential         | discarded        | --                   | active |
			| 4404 | 9         | 3         | 00318          | in        | 2026-07-29T18:55:00Z | clock_drift_quarantine     | open             | --                   | active |
			| 4405 | 12        | --        | EMP-0041       | in        | 2026-07-28T08:00:00Z | device_not_registered      | open             | --                   | active |

 ##7.3 Derived time -- the reconciliation (ማጣጣም) of roster against punches

	### AttendanceDay [DIST] -- one row per employee per day; computed from logs + roster + leave + policy, consumed by payroll
		- id                      -- primary key
		- uuid                    -- public identifier used in URLs and APIs
		- tenant_id               -- FK Entity (tenant root) -- NOT NULL, indexed; stamped by ModelTrait, never from a payload  -- new
		- entity_id               -- FK Entity -- the entity the day is worked for; doubles as the cost centre on the timesheet
		- employee_id             -- FK Employee -- the person summarized
		- date                    -- date -- the calendar day summarized -- UNIQUE (employee_id, date)
		- shift_id                -- FK Shift nullable -- rostered shift that day; NULL on a rest day or an unrostered date
		- shift_assignment_id     -- FK ShiftAssignment nullable  -- new2 -- the exact roster row the day was computed from; NULL = no roster, which is itself reportable (status not_scheduled or unscheduled_work)
		- attendance_policy_id    -- FK AttendancePolicy nullable  -- new2 -- the policy RESOLVED for this employee on this date, so the day's rules stay reconstructible forever
		- work_calendar_id        -- FK WorkCalendar nullable  -- new2 -- the calendar that classified the date
		- day_type_lookup_value_id -- FK LookupValue (CALENDAR_DAY_TYPE: working | weekend | holiday | half_day)  -- new2 -- WHAT KIND of day it was, from the calendar; independent of what the employee did
		- holiday_id              -- FK Holiday nullable  -- new2 -- the holiday observed; set when day_type = holiday and drives the public_holiday OT rate
		- day_status_lookup_value_id -- FK LookupValue (ATTENDANCE_DAY_STATUS: present | absent | late | early_leave | half_day | on_leave | holiday | weekend | rest_day | unscheduled_work | not_scheduled) -- the single HEADLINE outcome shown in lists and dashboards
		- is_exempt               -- bool  -- new2 -- resolved from AttendancePolicyAssignment.is_attendance_exempt: presence recorded, nothing flagged, nothing deducted
		- first_in_at             -- timestamp nullable -- earliest IN punch of the day; the arrival time lateness is measured from
		- last_out_at             -- timestamp nullable -- latest OUT punch of the day; the departure early leave is measured from
		- first_in_attendance_log_id -- FK AttendanceLog nullable  -- new2 -- traceability from the summary straight back to the punch that set first_in_at
		- last_out_attendance_log_id -- FK AttendanceLog nullable  -- new2 -- same, for last_out_at
		- scheduled_minutes       -- integer -- minutes the rostered shift expected, net of its unpaid break; 0 on a rest day
		- gross_worked_minutes    -- integer  -- new2 -- sum of the day's WORK intervals before rounding; a punched break is the GAP between two segments, so it is already excluded here
		- break_minutes           -- integer  -- new2 -- minutes inside punched OUT/IN break gaps, recorded whenever the employee punched one, whatever the policy's break_mode
		- auto_break_minutes      -- integer  -- new2 -- minutes the policy's auto_deduct rule removed ON TOP of what was punched; the two columns are NOT mutually exclusive, and auto_deduct tops up to the policy's break rather than stacking on it (see the AttendancePolicy break contract)
		- worked_minutes          -- integer -- FINAL payable worked time: gross minus any AUTO-deducted break, then rounded. The figure payroll reads
		- rounding_adjustment_minutes -- integer  -- new2 -- signed delta the rounding applied; worked_minutes is explainable without re-running the engine
		- grace_in_applied_minutes -- integer  -- new2 -- the late tolerance actually used (shift or policy, per shift_grace_overrides_policy)
		- grace_out_applied_minutes -- integer  -- new2 -- the early-leave tolerance actually used
		- early_in_minutes        -- integer  -- new2 -- minutes the employee arrived BEFORE shift start; the mirror of late_minutes, recorded whatever the early_start_mode, because a pattern of early arrival is reportable even where it is not paid
		- late_minutes            -- integer -- minutes late AFTER subtracting grace_in_applied_minutes; 0 inside tolerance
		- early_leave_minutes     -- integer -- minutes early AFTER subtracting grace_out_applied_minutes; 0 inside tolerance
		- absence_minutes         -- integer  -- new2 -- scheduled minutes neither worked nor covered by leave; the figure payroll deducts against
		- leave_minutes           -- integer  -- new2 -- scheduled minutes covered by an approved LeaveRequest, half-days included
		- night_minutes           -- integer  -- new2 -- worked minutes falling inside the night window; drives the night OT rate without re-reading the punches
		- overtime_minutes        -- integer default 0 -- APPROVED and payable OT only; equals SUM(AttendanceDayOvertime.approved_minutes WHERE is_payable)
		- unapproved_overtime_minutes -- integer  -- new2 -- detected beyond threshold but unapproved; visible to supervisors, never paid. v4 pushed raw (worked - scheduled) straight into the timesheet
		- leave_request_id        -- FK LeaveRequest nullable -- the approved leave covering the day; set when day_status = on_leave
		- payroll_period_id       -- FK PayrollPeriod nullable -- DEFERRED FK to s.9  -- new2 -- the pay period that owns and eventually locks this day
		- is_locked               -- bool -- true = immutable; the engine refuses to recalculate it
		- locked_at               -- timestamp nullable  -- new2 -- when it was locked
		- locked_by_user_id       -- FK User nullable  -- new2 -- who locked it; v4 had the flag with no owner and no timestamp
		- calculation_version     -- integer  -- new2 -- engine revision that produced the row, so a changed algorithm is detectable and replayable
		- recalculated_at         -- timestamp -- last time the engine rewrote this row
		- state                   -- active / inactive
		  -- note: the day is written even when nothing was rostered and nothing was punched. Absence is a CONCLUSION, which
		  -- requires a row to carry it; v4 produced no row without a published assignment, so unrostered absence was invisible.

		> examples:
			| id     | employee_id | date       | shift_id | day_type | day_status       | is_late | is_early_leave | sched_min | worked_min | late_min | absence_min | ot_min | unappr_ot | is_locked | state  |
			| ------ | ----------- | ---------- | -------- | -------- | ---------------- | ------- | -------------- | --------- | ---------- | -------- | ----------- | ------ | --------- | --------- | ------ |
			| 810221 | 14          | 2026-07-27 | 2        | working  | present          | false   | false          | 480       | 455        | 0        | 25          | 0      | 0         | false     | active |
			| 810222 | 7           | 2026-07-27 | 1        | working  | present          | false   | false          | 480       | 480        | 0        | 0           | 0      | 5         | false     | active |
			| 810223 | 22          | 2026-07-27 | 1        | working  | on_leave         | false   | false          | 480       | 0          | 0        | 0           | 0      | 0         | false     | active |
			| 810224 | 31          | 2026-07-27 | 4        | working  | late             | true    | true           | 480       | 416        | 19       | 64          | 0      | 0         | false     | active |
			| 810225 | 14          | 2026-07-26 | --       | weekend  | unscheduled_work | false   | false          | 0         | 120        | 0        | 0           | 120    | 0         | false     | active |
		> record example -- id 810224, a night-shift employee who came 24 minutes late and left early:
			id                             = 810224
			uuid                           = 4d71be03-9c28-41aa-8f65-7b0e2c93d517
			employee_id                    = 31
			tenant_id                      = 1
			entity_id                      = 9             (Bahir Dar branch)
			date                           = 2026-07-27
			shift_id                       = 4             (SH-NIGHT 19:00-03:30, is_overnight)
			shift_assignment_id            = 55214         (published roster row)
			attendance_policy_id           = 4             (POL-HOTEL)
			work_calendar_id               = 3             (CAL-HOTEL)
			day_type_lookup_value_id       = working
			holiday_id                     = --
			day_status_lookup_value_id     = late          -- headline; the early leave is carried by the flag below
			is_late                        = true
		
	### AttendanceDayInterval [LINE] -- new2 -- one row per paired IN -> OUT segment of a day; the worked-time arithmetic made auditable
		- id                      -- primary key
		- uuid                    -- public identifier used in URLs and APIs
		- attendance_day_id       -- FK AttendanceDay -- the day being decomposed; tenancy is copied down from it
		- sequence                -- integer -- position in chronological order, 1..n -- UNIQUE (attendance_day_id, sequence)
		- in_attendance_log_id    -- FK AttendanceLog nullable -- the punch that opened the segment; NULL on a segment reconstructed by an approved correction
		- out_attendance_log_id   -- FK AttendanceLog nullable -- the punch that closed it; NULL when the OUT punch is missing (is_incomplete)
		- in_at                   -- timestamp -- segment start; the IN punch, the approved requested time, or -- on the first segment under early_start_mode = clamp_to_schedule -- the SHIFT START, with the earlier real punch still linked from AttendanceDay.first_in_attendance_log_id
		- out_at                  -- timestamp nullable -- segment end; NULL while incomplete
		- minutes                 -- integer -- length of the segment; 0 while is_incomplete
		- night_minutes           -- integer -- portion of this segment inside the night window; these sum to AttendanceDay.night_minutes
		- is_break                -- bool -- true = this row is the GAP between two work segments, which is what a punched break actually is; break time becomes a record instead of an inference
		- is_incomplete           -- bool -- true = unpaired IN; the day still computes, carrying has_missed_punch and a missed_punch exception
		- state                   -- active / inactive
		
		> examples:
			| id     | attendance_day_id | seq | in_at                | out_at               | minutes | night_min | is_break | is_incomplete | state  |
			| ------ | ----------------- | --- | -------------------- | -------------------- | ------- | --------- | -------- | ------------- | ------ |
			| 920441 | 810221            | 1   | 2026-07-27T03:58:21Z | 2026-07-27T08:00:00Z | 241     | 0         | false    | false         | active |
			| 920442 | 810221            | 2   | 2026-07-27T08:00:00Z | 2026-07-27T08:30:00Z | 30      | 0         | true     | false         | active |
			| 920443 | 810221            | 3   | 2026-07-27T08:30:00Z | 2026-07-27T12:04:10Z | 214     | 0         | false    | false         | active |
			| 920444 | 810224            | 3   | 2026-07-27T21:45:00Z | 2026-07-28T03:05:00Z | 320     | 305       | false    | false         | active |
			| 920445 | 810226            | 1   | 2026-07-27T05:40:00Z | --                   | 0       | 0         | false    | true          | active |

	### OvertimeRequest [DIST] -- one row per OT approval document; approved minutes land on AttendanceDayOvertime and PayrollInput, approval via core Workflow
		- id                      -- primary key
		- uuid                    -- public identifier used in URLs and APIs
		- code                    -- via DocumentSequence (OT-2026-0221) -- the document number people quote
		- tenant_id               -- FK Entity (tenant root) -- NOT NULL, indexed; stamped by ModelTrait, never from a payload  -- new
		- entity_id               -- FK Entity -- owning tenant/branch; the cost centre the OT is charged to
		- employee_id             -- FK Employee -- who works the overtime
		- date                    -- date -- the day the overtime belongs to (the shift's date, not the clock date, for overnight work)
		- attendance_day_id       -- FK AttendanceDay nullable -- the attendance day evidencing the extra time; NULL on a pre-approval raised before the day exists
		- shift_assignment_id     -- FK ShiftAssignment nullable  -- new2 -- the rostered slot the overtime extends
		- overtime_type_lookup_value_id -- FK LookupValue (OVERTIME_TYPE: normal_day | night | weekend | public_holiday) -- the rate class; multipliers (1.5 / 1.75 / 2.0 / 2.5 under Ethiopian labour law) are StatutoryRule data, never columns
		- request_state_lookup_value_id -- FK LookupValue (OVERTIME_REQUEST_STATE: draft | pending | approved | rejected | cancelled) -- document state machine
		- is_pre_approved         -- bool  -- new2 -- true = raised BEFORE the work (the policy's overtime_requires_approval path); false = retrospective claim against already-detected minutes
		- start_at                -- timestamp -- requested overtime window start
		- end_at                  -- timestamp -- requested overtime window end
		- requested_minutes       -- integer -- minutes the employee or supervisor asks for
		- matched_minutes         -- integer nullable  -- new2 -- minutes of that window actually evidenced by punches; the approver sees claim against evidence instead of claim alone
		- approved_minutes        -- integer nullable -- minutes the approver allowed; may be trimmed below requested_minutes
		- compensation_lookup_value_id -- FK LookupValue (OVERTIME_COMPENSATION: paid | compensatory_leave) -- how it is settled; comp-off credits a LeaveTransaction adjustment instead of a PayrollInput
		- reason                  -- jsonb nullable -- business justification for the overtime
		- rejection_reason        -- jsonb nullable  -- new2 -- why it was refused; a rejection the employee can read
		- workflow_id             -- FK Workflow nullable  -- new2 -- core approval chain, consistent with every other approvable HR document
		- approver_employee_id    -- FK Employee nullable -- who decided
		- approved_at             -- timestamp nullable -- when it was approved
		- cancelled_at            -- timestamp nullable  -- new2 -- when the requester withdrew it
		- user_id                 -- FK User -- who created the row
		- state                   -- active / inactive
		  -- note: approved minutes reach payroll as a PayrollInput row with source_type = 'OvertimeRequest'. Double payment is blocked there -- by the input's UNIQUE (source_type, source_id, ...) on the feeder side and processed_in_payroll_run_id on the consumption side.
		  -- note: approval does not write a scalar onto the day; it creates or updates the matching AttendanceDayOvertime
		  -- row, which is the only thing payroll may bill. A rejected or cancelled request leaves its minutes in
		  -- AttendanceDay.unapproved_overtime_minutes.

		> examples:
			| id  | code         | employee_id | date       | overtime_type  | request_state | pre_appr | requested_min | matched_min | approved_min | compensation | approver | state  |
			| --- | ------------ | ----------- | ---------- | -------------- | ------------- | -------- | ------------- | ----------- | ------------ | ------------ | -------- | ------ |
			| 221 | OT-2026-0221 | 14          | 2026-07-26 | weekend        | approved      | true     | 120           | 120         | 120          | paid         | 7        | active |
			| 222 | OT-2026-0222 | 14          | 2026-07-20 | normal_day     | approved      | false    | 90            | 72          | 60           | paid         | 7        | active |
			| 223 | OT-2026-0223 | 31          | 2026-07-27 | night          | pending       | true     | 180           | 170         | --           | paid         | --       | active |
			| 224 | OT-2026-0224 | 22          | 2026-09-11 | public_holiday | draft         | true     | 240           | --          | --           | comp_leave   | --       | active |
			| 225 | OT-2026-0225 | 14          | 2026-07-13 | weekend        | rejected      | false    | 240           | 95          | --           | paid         | 7        | active |
		
	### AttendanceDayOvertime [LINE] -- new2 -- one row per OT class detected on a day; splits a day's extra time by the rate that applies to it and ties each slice to the approval that makes it payable
		- id                      -- primary key
		- uuid                    -- public identifier used in URLs and APIs
		- attendance_day_id       -- FK AttendanceDay -- the day the overtime was worked; tenancy copied down from it
		- overtime_type_lookup_value_id -- FK LookupValue (OVERTIME_TYPE: normal_day | night | weekend | public_holiday) -- the rate class, DERIVED by the engine from day_type, holiday_id and the night window, never typed by a user
		- overtime_request_id     -- FK OvertimeRequest nullable -- the approval covering this slice; NULL = detected but unapproved
		- compensation_lookup_value_id -- FK LookupValue (OVERTIME_COMPENSATION: paid | compensatory_leave) nullable -- copied from the approval once it exists
		- detected_minutes        -- integer -- minutes the punches support for this class, after the policy's daily threshold and min_block filter
		- approved_minutes        -- integer -- minutes the approver allowed for this class; 0 while unapproved
		- source                  -- text -- 'daily_threshold' | 'weekly_threshold' | 'unscheduled_day' | 'before_shift': WHICH rule produced the slice, so a weekly-threshold slice is never also counted daily. 'before_shift' is early-arrival time under early_start_mode = pay_if_approved
		- is_payable              -- bool -- true only when approved_minutes > 0 and (the request is approved OR the policy sets overtime_requires_approval = false); payroll reads nothing else
		- state                   -- active / inactive
		  -- note: UNIQUE (attendance_day_id, overtime_type_lookup_value_id, source). A day worked into the night on a
		  -- public holiday carries two rows at two multipliers -- the case v4's single overtime_minutes integer could not express.
		  -- note: SUM(approved_minutes WHERE is_payable) must equal AttendanceDay.overtime_minutes; the engine maintains both.
		> examples:
			| id     | attendance_day_id | overtime_type  | overtime_request_id | detected_min | approved_min | source           | is_payable | state  |
			| ------ | ----------------- | -------------- | ------------------- | ------------ | ------------ | ---------------- | ---------- | ------ |
			| 930551 | 810225            | weekend        | 221                 | 120          | 120          | unscheduled_day  | true       | active |
			| 930552 | 810224            | night          | 223                 | 170          | 0            | daily_threshold  | false      | active |
			| 930553 | 810222            | normal_day     | --                  | 5            | 0            | daily_threshold  | false      | active |
			| 930554 | 810230            | public_holiday | 224                 | 240          | 0            | unscheduled_day  | false      | active |
			| 930555 | 810231            | normal_day     | 226                 | 95           | 95           | weekly_threshold | true       | active |
		> record example -- id 930555, the slice created by crossing the 48-hour WEEK, not the 8-hour day:
			id                                = 930555
			uuid                              = b2704fac-6d19-4c87-9e35-08a1df5c2b70
			attendance_day_id                 = 810231        (employee 14, 2026-08-01, the weeks last worked day)
			overtime_type_lookup_value_id     = normal_day
			overtime_request_id               = 226           (OT-2026-0226, approved)
			compensation_lookup_value_id      = paid
			detected_minutes                  = 95            -- week worked 2975 against a 2880 threshold
			approved_minutes                  = 95
			source                            = weekly_threshold   -- NOT daily: no single day crossed 480
			is_payable                        = true
			state                             = active

	### AttendanceWeek [DIST] -- new2 -- one row per employee per calendar week; the bucket a weekly overtime threshold and every statutory weekly limit need in order to be computable at all
		- id                      -- primary key
		- uuid                    -- public identifier used in URLs and APIs
		- employee_id             -- FK Employee -- the person summarized
		- tenant_id               -- FK Entity (tenant root) -- NOT NULL, indexed; stamped by ModelTrait, never from a payload
		- entity_id               -- FK Entity -- owning tenant/branch
		- week_start_date         -- date -- first day of the week per WorkCalendar.week_start_day -- UNIQUE (employee_id, week_start_date)
		- work_calendar_id        -- FK WorkCalendar nullable -- the calendar that defined where the week starts
		- attendance_policy_id    -- FK AttendancePolicy nullable -- the policy resolved for the week; source of the thresholds evaluated below
		- scheduled_minutes       -- integer -- sum of the week's AttendanceDay.scheduled_minutes
		- worked_minutes          -- integer -- sum of the week's AttendanceDay.worked_minutes
		- night_minutes           -- integer -- sum of night minutes across the week; feeds night-rate reporting
		- absence_minutes         -- integer -- sum of uncovered scheduled minutes
		- leave_minutes           -- integer -- sum of leave-covered scheduled minutes
		- daily_overtime_minutes  -- integer -- OT already attributed to individual days by the daily threshold
		- weekly_overtime_minutes -- integer -- the EXTRA minutes the weekly threshold adds on top; attributed back to the last qualifying day as an AttendanceDayOvertime row with source = 'weekly_threshold', which is what prevents double counting
		- present_days            -- integer -- days with a worked status
		- absent_days             -- integer -- days flagged is_absent
		- late_count              -- integer -- days flagged is_late
		- rest_day_count          -- integer -- rostered rest days the employee genuinely did not work
		- consecutive_work_days   -- integer -- running streak of worked days at week end, carried across the week boundary
		- shortest_daily_rest_minutes -- integer nullable -- smallest gap between two consecutive shifts in the week; feeds the daily_rest breach check
		- is_over_weekly_threshold -- bool -- worked_minutes exceeded overtime_weekly_threshold_minutes (costs money)
		- is_over_max_weekly_minutes -- bool -- worked_minutes exceeded max_weekly_minutes (breaks the law); deliberately separate from the line above
		- is_locked               -- bool -- locked together with the days it summarizes
		- recalculated_at         -- timestamp -- last time the rollup was rebuilt
		- state                   -- active / inactive
		  -- note: fully derived from AttendanceDay. It exists because a weekly rule cannot be evaluated one day at a time,
		  -- and because the 48h ceiling must be checkable BEFORE the period closes, not discovered in payroll.
		> examples:
			| id    | employee_id | week_start_date | sched_min | worked_min | daily_ot | weekly_ot | absent_days | late_count | consec_days | over_threshold | state  |
			| ----- | ----------- | --------------- | --------- | ---------- | -------- | --------- | ----------- | ---------- | ----------- | -------------- | ------ |
			| 10021 | 14          | 2026-07-27      | 2880      | 2975       | 0        | 95        | 0           | 0          | 6           | true           | active |
			| 10022 | 7           | 2026-07-27      | 2400      | 2405       | 5        | 0         | 0           | 0          | 5           | false          | active |
			| 10023 | 22          | 2026-07-27      | 2400      | 1920       | 0        | 0         | 0           | 0          | 4           | false          | active |
			| 10024 | 31          | 2026-07-27      | 2880      | 2650       | 170      | 0         | 1           | 2          | 7           | false          | active |
			| 10025 | 44          | 2026-07-27      | 2880      | 0          | 0        | 0         | 6           | 0          | 0           | false          | active |

 ##7.4 Correction and consequence -- what is DONE with an attendance record

	### AttendanceException [DIST] -- one row per anomaly needing action; approving one mints correction punches and recalculates the day
		- id                      -- primary key
		- uuid                    -- public identifier used in URLs and APIs
		- tenant_id               -- FK Entity (tenant root) -- NOT NULL, indexed; stamped by ModelTrait, never from a payload  -- new
		- entity_id               -- FK Entity -- owning tenant/branch
		- employee_id             -- FK Employee -- the person the anomaly concerns
		- attendance_day_id       -- FK AttendanceDay -- the day in question; the anomaly is always anchored to a day, never floating
		- exception_type_lookup_value_id -- FK LookupValue (ATTENDANCE_EXCEPTION_TYPE: missed_punch | late_arrival | early_departure | unscheduled_absence | device_mismatch | punch_outside_window | duplicate_punch | unscheduled_work | no_roster) -- what went wrong
		- exception_state_lookup_value_id -- FK LookupValue (ATTENDANCE_EXCEPTION_STATE: open | pending_review | justified | rejected | regularized | escalated | cancelled) -- where the correction stands
		- exception_source_lookup_value_id -- FK LookupValue (ATTENDANCE_EXCEPTION_SOURCE: system | employee | supervisor)  -- new2 -- who raised it; a system-detected anomaly and an employee-raised correction are different documents with different SLAs
		- raised_at               -- timestamp  -- new2 -- business detection time; created_at is a technical column, this is the one HR reports on
		- sla_due_at              -- timestamp nullable  -- new2 -- raised_at + the policy's exception_sla_hours; the review deadline
		- escalated_at            -- timestamp nullable  -- new2 -- when the SLA last lapsed and the item moved up
		- escalation_level        -- integer default 0  -- new2 -- how many times it has escalated; unreviewed exceptions can no longer sit open forever
		- is_within_correction_window -- bool  -- new2 -- evaluated against the policy's correction_window_days at submission; false means a supervisor override is required to act on it
		- employee_note           -- jsonb nullable -- the employee's own justification, in their words
		- requested_first_in_at   -- timestamp nullable -- the corrected clock-in the employee asks to apply on approval
		- requested_last_out_at   -- timestamp nullable -- the corrected clock-out
		- applied_in_attendance_log_id -- FK AttendanceLog nullable  -- new2 -- the manual IN punch minted when the correction was approved
		- applied_out_attendance_log_id -- FK AttendanceLog nullable  -- new2 -- the manual OUT punch; together these keep the log append-only instead of letting an approval edit history
		- converted_leave_request_id -- FK LeaveRequest nullable  -- new2 -- resolution path for an absence: convert it to leave against a balance (or to loss-of-pay when the balance is exhausted) instead of only accepting or rejecting it
		- workflow_id             -- FK Workflow nullable  -- new2 -- core approval chain driving the review
		- reviewer_employee_id    -- FK Employee nullable -- who decided
		- reviewed_at             -- timestamp nullable -- when the decision was taken
		- resolution_note         -- jsonb nullable -- the reviewer's reasoning, readable by the employee
		- user_id                 -- FK User -- who created the row (the detector, or HR)
		- state                   -- active / inactive
		  -- note: evidence (sick note, security log, gate register) rides DocumentAttachment ('HR:AttendanceException').
		  -- note: a REVIEWED exception is a historical decision and is never rewritten by a later recalculation. An OPEN
		  -- exception whose anomaly has disappeared is auto-moved to regularized. This is v4 behaviour, kept and stated.
		  -- note: UNIQUE (attendance_day_id, exception_type_lookup_value_id) on OPEN rows -- one live anomaly of a kind per day.
		> examples:
			| id   | employee_id | attendance_day_id | exception_type      | exception_state | source   | raised_at            | sla_due_at           | esc_level | reviewer | state  |
			| ---- | ----------- | ----------------- | ------------------- | --------------- | -------- | -------------------- | -------------------- | --------- | -------- | ------ |
			| 5501 | 31          | 810224            | late_arrival        | justified       | system   | 2026-07-28T00:15:00Z | 2026-07-30T00:15:00Z | 0         | 7        | active |
			| 5502 | 14          | 810221            | missed_punch        | regularized     | employee | 2026-07-28T06:40:00Z | 2026-07-30T06:40:00Z | 0         | 7        | active |
			| 5503 | 22          | 810223            | unscheduled_absence | rejected        | system   | 2026-07-28T00:15:00Z | 2026-07-30T00:15:00Z | 0         | 7        | active |
			| 5504 | 7           | 810222            | early_departure     | pending_review  | employee | 2026-07-28T09:02:00Z | 2026-07-30T09:02:00Z | 0         | --       | active |
			| 5505 | 44          | 810226            | device_mismatch     | escalated       | system   | 2026-07-26T12:00:00Z | 2026-07-28T12:00:00Z | 2         | --       | active |

	### WorkingTimeBreach [DIST] -- new2 -- one row per statutory working-time limit crossed; the compliance half of attendance, which v4 referenced in prose but modelled nowhere
		- id                      -- primary key
		- uuid                    -- public identifier used in URLs and APIs
		- tenant_id               -- FK Entity (tenant root) -- NOT NULL, indexed; stamped by ModelTrait, never from a payload
		- entity_id               -- FK Entity -- owning tenant/branch; the employer answerable for the breach
		- employee_id             -- FK Employee -- the person the limit protects
		- attendance_day_id       -- FK AttendanceDay nullable -- set for a DAY-scoped breach (daily_rest, minimum_break, overtime_daily_cap)
		- attendance_week_id      -- FK AttendanceWeek nullable -- set for a WEEK-scoped breach (weekly_hours, weekly_rest, consecutive_days, overtime_weekly_cap)
		- breach_type_lookup_value_id -- FK LookupValue (WORKING_TIME_BREACH_TYPE: daily_rest | weekly_rest | weekly_hours | consecutive_days | minimum_break | overtime_daily_cap | overtime_weekly_cap | overtime_annual_cap) -- which limit was crossed
		- breach_state_lookup_value_id -- FK LookupValue (WORKING_TIME_BREACH_STATE: open | acknowledged | resolved | waived) -- how far the handling has got
		- statutory_rule_id       -- FK StatutoryRule nullable -- DEFERRED FK to s.8 -- the legal knob crossed; NULL = an entity policy limit rather than a statutory one
		- attendance_policy_id    -- FK AttendancePolicy nullable -- the policy whose limit was evaluated
		- detected_at             -- timestamp -- when the sweep found it
		- observed_value          -- integer -- what actually happened (9 hours of rest, 49 hours worked, 7 consecutive days)
		- limit_value             -- integer -- what was allowed (11, 48, 6)
		- measure_unit_lookup_value_id -- FK LookupValue (STATUTORY_CONFIG_UNIT: hours | days | minutes ...) -- the unit both values are expressed in; reuses the section 8 catalogue rather than inventing a second one
		- acknowledged_by_employee_id -- FK Employee nullable -- the supervisor or HR officer who accepted the finding
		- acknowledged_at         -- timestamp nullable -- when it was acknowledged
		- resolution_note         -- jsonb nullable -- what was changed so it does not recur (roster edit, extra rest day)
		- waiver_reason           -- jsonb nullable -- why the breach was accepted without remedy; a waiver must be justified in writing
		- user_id                 -- FK User -- who created the row (the detector, or HR)
		- state                   -- active / inactive
		  -- note: detected by the same nightly sweep that writes AttendanceWeek, so a breach surfaces BEFORE the roster
		  -- repeats it. An open breach does not block payroll -- it blocks the next roster publication for that employee.
		  -- note: minimum_break is evaluated ONLY where the resolved policy sets break_mode = punched. Under auto_deduct the
		  -- break is assumed taken, and under none there is no break to take -- so in a 2-punch entity this check would
		  -- otherwise fire for every employee every day and train people to ignore the whole queue.

		> examples:
			| id   | employee_id | attendance_day_id | attendance_week_id | breach_type      | breach_state | observed | limit | unit  | detected_at          | state  |
			| ---- | ----------- | ----------------- | ------------------ | ---------------- | ------------ | -------- | ----- | ----- | -------------------- | ------ |
			| 6601 | 31          | 810224            | --                 | daily_rest       | open         | 9        | 11    | hours | 2026-07-28T00:20:00Z | active |
			| 6602 | 14          | --                | 10021              | weekly_hours     | acknowledged | 49       | 48    | hours | 2026-08-03T00:20:00Z | active |
			| 6603 | 31          | --                | 10024              | consecutive_days | open         | 7        | 6     | days  | 2026-08-03T00:20:00Z | active |
			| 6604 | 14          | 810225            | --                 | minimum_break    | resolved     | 0        | 30    | minut | 2026-07-27T00:20:00Z | active |
			| 6605 | 44          | --                | 10025              | weekly_rest      | waived       | 0        | 24    | hours | 2026-08-03T00:20:00Z | active |

	### AttendanceCounter [DIST] -- new2 -- one row per employee per rolling window; the lateness and absence counters that turn an attendance record into a disciplinary action
		- id                      -- primary key
		- uuid                    -- public identifier used in URLs and APIs
		- tenant_id               -- FK Entity (tenant root) -- NOT NULL, indexed; stamped by ModelTrait, never from a payload
		- entity_id               -- FK Entity -- owning tenant/branch
		- employee_id             -- FK Employee -- the person counted
		- period_start_date       -- date -- rolling window start (calendar month, quarter, or the offence's lookback_months) -- UNIQUE (employee_id, period_start_date, period_end_date)
		- period_end_date         -- date -- rolling window end
		- late_count              -- integer -- days flagged is_late after grace inside the window
		- late_minutes            -- integer -- total late minutes inside the window; distinguishes five 2-minute slips from five 40-minute ones
		- early_leave_count       -- integer -- days flagged is_early_leave
		- absence_day_count       -- integer -- total absent days in the window (D in the Bradford formula)
		- absence_spell_count     -- integer -- number of CONSECUTIVE absence runs (S in the formula); two one-day spells disrupt more than one two-day spell
		- unjustified_absence_count -- integer -- absences whose exception was rejected or never raised; the figure a disciplinary case actually rests on
		- missed_punch_count      -- integer -- missed_punch exceptions in the window; a pattern here is usually a process or device problem, not misconduct
		- consecutive_absence_days -- integer -- current unexplained run; the statutory job-abandonment trigger
		- bradford_factor         -- integer ???? -- S^2 x D, the standard short-term-absence index; bands 50 / 100 / 200 drive the trigger state
		- trigger_state_lookup_value_id -- FK LookupValue (ATTENDANCE_TRIGGER_STATE: none | warning_due | escalated | actioned) -- whether a threshold has been crossed and what has been done about it
		- disciplinary_offense_id -- FK DisciplinaryOffense nullable -- DEFERRED FK to s.11 -- the offence whose threshold was crossed (OFF-LATE-REPEAT, OFF-ABSENT-UNAUTH)
		- disciplinary_case_id    -- FK DisciplinaryCase nullable -- DEFERRED FK to s.11 -- the case opened from this counter; set once, so one window can never raise two cases
		- recalculated_at         -- timestamp -- last time the counters were rebuilt from the days
		- state                   -- active / inactive
		  -- note: fully derived from AttendanceDay and reproducible, but MATERIALIZED on purpose: a disciplinary case must
		  -- cite the exact figures that triggered it at the moment it was raised, and that is a transaction, not a report.
		  -- The Reports module still owns absenteeism analytics; this table owns only the trigger.
		  -- note: trigger_state moves to warning_due when a DisciplinaryOffense threshold is met; opening the case stamps
		  -- disciplinary_case_id and moves it to actioned. Nothing here issues a sanction -- section 11 does.
		> examples:
			| id   | employee_id | period_start | period_end | late_count | late_min | absence_days | absence_spells | unjustified | bradford | trigger_state | case_id | state  |
			| ---- | ----------- | ------------ | ---------- | ---------- | -------- | ------------ | -------------- | ----------- | -------- | ------------- | ------- | ------ |
			| 7701 | 31          | 2026-07-01   | 2026-07-31 | 4          | 96       | 1            | 1              | 1           | 1        | warning_due   | 312     | active |
			| 7702 | 14          | 2026-07-01   | 2026-07-31 | 0          | 0        | 0            | 0              | 0           | 0        | none          | --      | active |
			| 7703 | 44          | 2026-07-01   | 2026-07-31 | 2          | 31       | 6            | 3              | 6           | 54       | escalated     | --      | active |
			| 7704 | 22          | 2026-05-01   | 2026-07-31 | 7          | 148      | 2            | 2              | 0           | 8        | actioned      | 298     | active |
			| 7705 | 15          | 2026-07-01   | 2026-07-31 | 0          | 0        | 4            | 1              | 4           | 4        | warning_due   | --      | active |


-- =============================================================================
--  MIGRATION ORDER FOR THIS SECTION (14 tables: 5 pre-existing, 9 new)
--    070000  attendance_policies                 -- new2 table
--    070001  attendance_policy_assignments       -- new2 table
--    070002  attendance_devices                  -- ALTER: device_state_lookup_value_id,
--                                                   sync_mode_lookup_value_id, timezone,
--                                                   firmware_version, last_sync_at,
--                                                   sync_watermark_punched_at, clock_drift_seconds
--    070003  employee_device_enrollments         -- ALTER: pushed_to_device_at,
--                                                   removed_from_device_at, sync_error
--    070004  attendance_logs                     -- ALTER: employee_device_enrollment_id,
--                                                   device_punched_at, device_timezone,
--                                                   clock_skew_seconds, natural_key (+UNIQUE),
--                                                   credential_ref, is_inside_geo_fence,
--                                                   manual_reason, is_duplicate, voided_at,
--                                                   voided_by_user_id, void_reason
--    070005  unmatched_attendance_punches        -- new2 table
--    070006  attendance_days                     -- ALTER: shift_assignment_id,
--                                                   attendance_policy_id, work_calendar_id,
--                                                   day_type_lookup_value_id, holiday_id,
--                                                   is_late, is_early_leave, is_absent,
--                                                   is_half_day, has_missed_punch,
--                                                   is_unscheduled_work, is_exempt,
--                                                   first_in_attendance_log_id,
--                                                   last_out_attendance_log_id,
--                                                   gross_worked_minutes, break_minutes,
--                                                   auto_break_minutes,
--                                                   rounding_adjustment_minutes,
--                                                   grace_in_applied_minutes,
--                                                   grace_out_applied_minutes, early_in_minutes,
--                                                   absence_minutes,
--                                                   leave_minutes, night_minutes,
--                                                   unapproved_overtime_minutes,
--                                                   payroll_period_id, locked_at,
--                                                   locked_by_user_id, calculation_version
--    070007  attendance_day_intervals            -- new2 table
--    070008  overtime_requests                   -- ALTER: shift_assignment_id, is_pre_approved,
--                                                   matched_minutes, rejection_reason,
--                                                   workflow_id, cancelled_at
--    070009  attendance_day_overtimes            -- new2 table
--    070010  attendance_weeks                    -- new2 table
--    070011  attendance_exceptions               -- ALTER: exception_source_lookup_value_id,
--                                                   raised_at, sla_due_at, escalated_at,
--                                                   escalation_level,
--                                                   is_within_correction_window,
--                                                   applied_in_attendance_log_id,
--                                                   applied_out_attendance_log_id,
--                                                   converted_leave_request_id, workflow_id
--    070012  working_time_breaches               -- new2 table
--    070013  attendance_counters                 -- new2 table
--  Deferred-FK follow-ups: attendance_days.payroll_period_id after s.9,
--  working_time_breaches.statutory_rule_id after s.8,
--  attendance_counters.disciplinary_offense_id + disciplinary_case_id after s.11.
--
--  LOOKUP SEEDING -- 12 new types (ATTENDANCE_DEVICE_STATE, ATTENDANCE_DEVICE_SYNC_MODE,
--  ATTENDANCE_POLICY_SCOPE, ATTENDANCE_ROUNDING_MODE, ATTENDANCE_BREAK_MODE,
--  ATTENDANCE_EARLY_START_MODE,
--  ATTENDANCE_EXCEPTION_SOURCE, UNMATCHED_PUNCH_REASON, UNMATCHED_PUNCH_STATE,
--  WORKING_TIME_BREACH_TYPE, WORKING_TIME_BREACH_STATE, ATTENDANCE_TRIGGER_STATE)
--  plus new values on existing types: 3 on
--  ATTENDANCE_DAY_STATUS (rest_day, unscheduled_work, not_scheduled), 3 on
--  ATTENDANCE_EXCEPTION_STATE (pending_review, escalated, cancelled) and 4 on
--  ATTENDANCE_EXCEPTION_TYPE (punch_outside_window, duplicate_punch,
--  unscheduled_work, no_roster).
-- =============================================================================



ISSUES
	overtime
	global rule: what if the employee abscent 20 days in 6 month