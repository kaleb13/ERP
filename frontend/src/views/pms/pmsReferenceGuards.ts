import {
  ratingScalesStore,
  ratingScalePointsStore,
  type RatingScaleUse
} from './ratingScaleData';
import {
  ratingLevelSetsStore,
  ratingLevelsStore,
  type RatingLevelSetRecord
} from './ratingLevelSetData';
import {
  performanceFrameworksStore,
  isFrameworkVersionLocked
} from './performanceFrameworkData';
import { achievementBandsStore } from './achievementBandData';
import {
  evaluationCriteriaSetsStore,
  evaluationCriteriaStore,
  getAllowedScaleUsesForCriteriaUse,
  type EvaluationCriteriaSetRecord
} from './evaluationCriteriaSetData';
import {
  evaluationSchemesStore,
  evaluationSchemeComponentsStore
} from './evaluationSchemeData';
import {
  consequenceRulesStore,
  topPerformerRulesStore
} from './outcomeRulesData';
import { measuresStore, initiativeObjectiveLinksStore } from './d1/measuresData';
import { stakeholderSegmentRatingsStore } from './d1/strategyData';
import { scorecardsStore } from './scorecardData';
import { evaluationSchemeScopesStore } from './monitoringSetupData';
import { performanceSurveysStore, surveyAnswersStore } from './performanceSurveyData';
import {
  scorecardEvaluationsStore,
  evaluationMeasuresStore,
  measureRatingsStore,
  evaluationActivitiesStore,
  evaluationComponentsStore
} from './scorecardEvaluationData';
import {
  appraisalsStore,
  appraisalComponentsStore,
  criterionRatingsStore
} from './appraisalData';
import { calibrationLinesStore, calibrationsStore } from './appraisalCalibrationData';
import { annualSummariesStore } from './annualSummaryData';
import { performancePeriodsStore } from './performancePeriodData';
import {
  specialCasesStore,
  extensionRequestsStore,
  isExtensionGranted
} from './evaluationExceptionData';

// ═════════════════════════════════════════════════════════════════════════════
// CROSS-TABLE REFERENCE & VERSION-LOCK GUARDS (`PMS/hr_pms-v9.sql` §14.1)
// One place that knows every record pointing at a Rating Scale, Rating Level Set,
// Criteria Set or Evaluation Scheme (and their child rows) across Designer 1
// (measures, initiatives, stakeholder ratings), Designer 2 (scorecards, scheme
// routing) and Designer 3 (#14.8 evaluation, #14.9 outcomes).
// Only views import this file, so it is free to read every data store.
// ═════════════════════════════════════════════════════════════════════════════

export interface LockCheckResult {
  locked: boolean;
  reason: string;
}

export interface ReferenceCheckResult {
  referenced: boolean;
  summary: string;
  usedByAchievementBands: boolean;
  usedByCriteriaSets: boolean;
}

function countLabel(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

function pushCount(parts: string[], count: number, singular: string, plural?: string) {
  if (count > 0) parts.push(countLabel(count, singular, plural));
}

function joinParts(parts: string[]): string | null {
  return parts.length > 0 ? `Referenced by ${parts.join(', ')}.` : null;
}

// ─── Rating Scale Point ──────────────────────────────────────────────────────

function scalePointReferenceParts(pointIds: Set<number>): string[] {
  const has = (id: number | null | undefined) => id != null && pointIds.has(id);
  const parts: string[] = [];
  pushCount(parts, achievementBandsStore.value.filter((b) => has(b.rating_scale_point_id)).length, 'achievement band');
  pushCount(parts, surveyAnswersStore.value.filter((a) => has(a.rating_scale_point_id)).length, 'survey answer');
  pushCount(parts, criterionRatingsStore.value.filter((r) => has(r.rating_scale_point_id)).length, 'appraisal rating');
  pushCount(
    parts,
    evaluationMeasuresStore.value.filter((m) => has(m.rating_scale_point_id)).length +
      measureRatingsStore.value.filter((m) => has(m.rating_scale_point_id)).length +
      evaluationActivitiesStore.value.filter((m) => has(m.rating_scale_point_id)).length,
    'scorecard evaluation rating'
  );
  pushCount(parts, initiativeObjectiveLinksStore.value.filter((l) => has(l.impact_rating_scale_point_id)).length, 'initiative impact rating');
  pushCount(parts, stakeholderSegmentRatingsStore.value.filter((r) => has(r.rating_scale_point_id)).length, 'stakeholder rating');
  return parts;
}

/** Everything that points at one `RatingScalePoint`; `null` when it is free to delete. */
export function getScalePointReferenceSummary(pointId: number): string | null {
  return joinParts(scalePointReferenceParts(new Set([pointId])));
}

// ─── Rating Scale ────────────────────────────────────────────────────────────

/**
 * A `RatingScale` is locked when achievement bands of a locked framework version use its
 * points, or a locked criteria set is rated on it.
 */
export function getRatingScaleLockInfo(scaleId: number): LockCheckResult {
  const scalePointIds = new Set(
    ratingScalePointsStore.value
      .filter((p) => p.rating_scale_id === scaleId)
      .map((p) => p.id)
  );

  const lockedBandFrameworks: string[] = [];
  for (const band of achievementBandsStore.value) {
    if (!scalePointIds.has(band.rating_scale_point_id)) continue;
    const fw = performanceFrameworksStore.value.find(
      (f) => f.id === band.performance_framework_id
    );
    if (fw && isFrameworkVersionLocked(fw)) {
      const label = `${fw.name} (v${fw.version})`;
      if (!lockedBandFrameworks.includes(label)) lockedBandFrameworks.push(label);
    }
  }
  if (lockedBandFrameworks.length > 0) {
    return {
      locked: true,
      reason: `Referenced by Achievement Bands on locked framework version ${lockedBandFrameworks.join(', ')}. Create a new scale to alter points or values.`
    };
  }

  const referencingSets = evaluationCriteriaSetsStore.value.filter(
    (s) => s.rating_scale_id === scaleId
  );
  for (const cSet of referencingSets) {
    const setLock = getCriteriaSetLockInfo(cSet);
    if (setLock.locked) {
      return {
        locked: true,
        reason: `Used by locked criteria set "${cSet.name} (${cSet.code})". Create a new scale to alter points or values.`
      };
    }
  }

  return { locked: false, reason: '' };
}

export function getRatingScaleReferenceInfo(scaleId: number): ReferenceCheckResult {
  const scalePointIds = new Set(
    ratingScalePointsStore.value
      .filter((p) => p.rating_scale_id === scaleId)
      .map((p) => p.id)
  );

  const matchingBands = achievementBandsStore.value.filter((b) =>
    scalePointIds.has(b.rating_scale_point_id)
  );
  const matchingCriteriaSets = evaluationCriteriaSetsStore.value.filter(
    (s) => s.rating_scale_id === scaleId
  );
  const matchingMeasures = measuresStore.value.filter((m) => m.rating_scale_id === scaleId);

  const parts: string[] = [];
  if (matchingCriteriaSets.length > 0) {
    const codes = matchingCriteriaSets.slice(0, 2).map((s) => s.code).join(', ');
    parts.push(
      `criteria set${matchingCriteriaSets.length === 1 ? '' : 's'} (${codes}${matchingCriteriaSets.length > 2 ? '…' : ''})`
    );
  }
  pushCount(parts, matchingMeasures.length, 'measure');
  // Point-level referrers (bands, answers, ratings) roll up to the scale.
  parts.push(...scalePointReferenceParts(scalePointIds));

  return {
    referenced: parts.length > 0,
    summary: parts.length > 0 ? `Referenced by ${parts.join(', ')}.` : '',
    usedByAchievementBands: matchingBands.length > 0,
    usedByCriteriaSets: matchingCriteriaSets.length > 0
  };
}

/**
 * Changing `RatingScale.use_lookup_value_id` must keep the scale valid for every record that
 * already uses it (`hr_pms-v9.sql` L382: "keeps a scale out of the wrong picker").
 */
export function validateRatingScaleUseChange(
  scaleId: number,
  nextUse: RatingScaleUse
): string | null {
  const current = ratingScalesStore.value.find((s) => s.id === scaleId);
  if (current && current.use_lookup_value_id === nextUse) return null;

  const scalePointIds = new Set(
    ratingScalePointsStore.value.filter((p) => p.rating_scale_id === scaleId).map((p) => p.id)
  );
  const has = (id: number | null | undefined) => id != null && scalePointIds.has(id);

  if (
    nextUse !== 'achievement_level' &&
    achievementBandsStore.value.some((b) => has(b.rating_scale_point_id))
  ) {
    return 'Cannot change Use away from Achievement Level while Achievement Bands reference this scale.';
  }

  // Every criteria set rated on this scale must still accept the new use.
  const blockedSet = evaluationCriteriaSetsStore.value.find(
    (s) =>
      s.rating_scale_id === scaleId &&
      !getAllowedScaleUsesForCriteriaUse(s.use_lookup_value_id).includes(nextUse)
  );
  if (blockedSet) {
    return `Cannot change Use: criteria set "${blockedSet.name} (${blockedSet.code})" does not accept that kind of scale.`;
  }

  if (
    nextUse !== 'qualitative_measure' &&
    measuresStore.value.some((m) => m.rating_scale_id === scaleId)
  ) {
    return 'Cannot change Use away from Qualitative Measure while measures are rated on this scale.';
  }
  if (
    nextUse !== 'initiative_impact' &&
    initiativeObjectiveLinksStore.value.some((l) => has(l.impact_rating_scale_point_id))
  ) {
    return 'Cannot change Use away from Initiative Impact while initiative impact ratings use this scale.';
  }
  if (
    nextUse !== 'stakeholder_attribute' &&
    stakeholderSegmentRatingsStore.value.some((r) => has(r.rating_scale_point_id))
  ) {
    return 'Cannot change Use away from Stakeholder Attribute while stakeholder ratings use this scale.';
  }
  return null;
}

// ─── Rating Level Set / Rating Level ─────────────────────────────────────────

/**
 * Per hr_pms-v9.sql (line 646):
 * `performance_framework_id -- FK PerformanceFramework -- owning framework version; locks with it`
 */
export function getRatingLevelSetLockInfo(
  setRec: RatingLevelSetRecord | null | undefined
): LockCheckResult {
  if (!setRec) return { locked: false, reason: '' };
  const fw = performanceFrameworksStore.value.find(
    (f) => f.id === setRec.performance_framework_id
  );
  if (fw && isFrameworkVersionLocked(fw)) {
    return {
      locked: true,
      reason: `Owning framework version ${fw.name} (v${fw.version}) is locked because period scorecards exist or it is published. Issue a new framework version to modify result bands.`
    };
  }
  return { locked: false, reason: '' };
}

function ratingLevelReferenceParts(levelIds: Set<number>): string[] {
  const has = (id: number | null | undefined) => id != null && levelIds.has(id);
  const parts: string[] = [];
  pushCount(parts, consequenceRulesStore.value.filter((r) => has(r.rating_level_id)).length, 'consequence rule');
  pushCount(parts, topPerformerRulesStore.value.filter((r) => has(r.min_rating_level_id)).length, 'top-performer rule');
  pushCount(parts, scorecardEvaluationsStore.value.filter((e) => has(e.rating_level_id)).length, 'scorecard evaluation');
  pushCount(parts, appraisalsStore.value.filter((a) => has(a.rating_level_id)).length, 'appraisal');
  pushCount(parts, calibrationLinesStore.value.filter((l) => has(l.rating_level_id)).length, 'calibration line');
  pushCount(parts, annualSummariesStore.value.filter((s) => has(s.rating_level_id)).length, 'annual summary', 'annual summaries');
  return parts;
}

/** Everything that points at one `RatingLevel` band; `null` when it is free to delete. */
export function getRatingLevelReferenceSummary(levelId: number): string | null {
  return joinParts(ratingLevelReferenceParts(new Set([levelId])));
}

export function getRatingLevelSetReferenceSummary(setId: number): string | null {
  const bandIds = new Set(
    ratingLevelsStore.value
      .filter((l) => l.rating_level_set_id === setId)
      .map((l) => l.id)
  );
  const parts: string[] = [];
  pushCount(parts, evaluationSchemesStore.value.filter((s) => s.rating_level_set_id === setId).length, 'evaluation scheme');
  parts.push(...ratingLevelReferenceParts(bandIds));
  return joinParts(parts);
}

// ─── Criteria Set / Criterion ────────────────────────────────────────────────

/**
 * Per hr_pms-v9.sql (line 512):
 * `an EvaluationCriteriaSet used by a locked version is read-only; changing its form means a new set`
 * Applies both when pinned directly via `performance_framework_id` AND when referenced by an
 * `EvaluationSchemeComponent` of an `EvaluationScheme` owned by a locked `PerformanceFramework`.
 */
export function getCriteriaSetLockInfo(
  setRec: EvaluationCriteriaSetRecord | null | undefined
): LockCheckResult {
  if (!setRec) return { locked: false, reason: '' };

  if (setRec.performance_framework_id !== null) {
    const fw = performanceFrameworksStore.value.find(
      (f) => f.id === setRec.performance_framework_id
    );
    if (fw && isFrameworkVersionLocked(fw)) {
      return {
        locked: true,
        reason: `Pinned to locked framework version ${fw.name} (v${fw.version}). Create a new criteria set to modify questions or leaf weights.`
      };
    }
  }

  const usingComps = evaluationSchemeComponentsStore.value.filter(
    (c) => c.evaluation_criteria_set_id === setRec.id && c.state === 'active'
  );
  for (const comp of usingComps) {
    const scheme = evaluationSchemesStore.value.find(
      (s) => s.id === comp.evaluation_scheme_id
    );
    if (!scheme) continue;
    const fw = performanceFrameworksStore.value.find(
      (f) => f.id === scheme.performance_framework_id
    );
    if (fw && isFrameworkVersionLocked(fw)) {
      return {
        locked: true,
        reason: `Used by scheme "${scheme.name} (${scheme.code})" on locked framework version ${fw.name} (v${fw.version}). Create a new criteria set to modify questions.`
      };
    }
  }

  return { locked: false, reason: '' };
}

function criterionReferenceParts(criterionIds: Set<number>): string[] {
  const parts: string[] = [];
  pushCount(parts, surveyAnswersStore.value.filter((a) => criterionIds.has(a.evaluation_criterion_id)).length, 'survey answer');
  pushCount(parts, criterionRatingsStore.value.filter((r) => criterionIds.has(r.evaluation_criterion_id)).length, 'appraisal rating');
  return parts;
}

/** Everything that points at one `EvaluationCriterion`; `null` when it is free to delete. */
export function getCriterionReferenceSummary(criterionId: number): string | null {
  return joinParts(criterionReferenceParts(new Set([criterionId])));
}

export function getCriteriaSetReferenceSummary(setId: number): string | null {
  const parts: string[] = [];
  const schemeIds = new Set(
    evaluationSchemeComponentsStore.value
      .filter((c) => c.evaluation_criteria_set_id === setId)
      .map((c) => c.evaluation_scheme_id)
  );
  if (schemeIds.size > 0) {
    const names = evaluationSchemesStore.value
      .filter((s) => schemeIds.has(s.id))
      .map((s) => s.code);
    parts.push(`evaluation scheme${names.length === 1 ? '' : 's'} (${names.join(', ')})`);
  }
  pushCount(parts, performanceSurveysStore.value.filter((s) => s.evaluation_criteria_set_id === setId).length, 'performance survey');
  const criterionIds = new Set(
    evaluationCriteriaStore.value
      .filter((c) => c.evaluation_criteria_set_id === setId)
      .map((c) => c.id)
  );
  parts.push(...criterionReferenceParts(criterionIds));
  return joinParts(parts);
}

/**
 * A set already answered in a survey or an appraisal must keep its rating scale: the stored
 * answers are points of that scale.
 */
export function getCriteriaSetScaleChangeBlocker(setId: number): string | null {
  const criterionIds = new Set(
    evaluationCriteriaStore.value
      .filter((c) => c.evaluation_criteria_set_id === setId)
      .map((c) => c.id)
  );
  const parts = criterionReferenceParts(criterionIds);
  return parts.length > 0
    ? `Rating scale cannot change: this set already has ${parts.join(' and ')} on the current scale.`
    : null;
}

// ─── Evaluation Scheme / Component ───────────────────────────────────────────

function schemeComponentReferenceParts(componentIds: Set<number>): string[] {
  const parts: string[] = [];
  pushCount(parts, evaluationComponentsStore.value.filter((c) => componentIds.has(c.evaluation_scheme_component_id)).length, 'scorecard evaluation component');
  pushCount(parts, appraisalComponentsStore.value.filter((c) => componentIds.has(c.evaluation_scheme_component_id)).length, 'appraisal component');
  return parts;
}

/** Everything that points at one `EvaluationSchemeComponent`; `null` when it is free to delete. */
export function getSchemeComponentReferenceSummary(componentId: number): string | null {
  return joinParts(schemeComponentReferenceParts(new Set([componentId])));
}

export function getEvaluationSchemeReferenceSummary(schemeId: number): string | null {
  const parts: string[] = [];
  pushCount(parts, scorecardsStore.value.filter((s) => s.evaluation_scheme_id === schemeId).length, 'scorecard');
  pushCount(parts, evaluationSchemeScopesStore.value.filter((s) => s.evaluation_scheme_id === schemeId).length, 'scheme scope rule');
  pushCount(parts, scorecardEvaluationsStore.value.filter((e) => e.evaluation_scheme_id === schemeId).length, 'scorecard evaluation');
  pushCount(parts, appraisalsStore.value.filter((a) => a.evaluation_scheme_id === schemeId).length, 'appraisal');
  const componentIds = new Set(
    evaluationSchemeComponentsStore.value
      .filter((c) => c.evaluation_scheme_id === schemeId)
      .map((c) => c.id)
  );
  // Evaluations and appraisals are already counted; keep only what they do not cover.
  if (parts.length === 0) parts.push(...schemeComponentReferenceParts(componentIds));
  return joinParts(parts);
}

// ─── Evaluation Exceptions (`#14.8`: special cases and extension requests) ───
// Both tables are flat (no child rows). Downstream they are pointed at by appraisals (the case
// that set the basis, the extension that allowed a late appraisal) and by scorecard evaluations
// (the extension that allowed a late result). No `#14.9` outcome table points at either one.

/** An applied case is read-only by rule; a withdrawn one is kept as the audit trail. */
export function getSpecialCaseLockInfo(caseId: number): LockCheckResult {
  const record = specialCasesStore.value.find((c) => c.id === caseId);
  if (record?.case_state_lookup_value_id === 'applied') {
    return {
      locked: true,
      reason: 'This case is applied, so it is read-only. Withdraw it and register a replacement instead.'
    };
  }
  if (record?.case_state_lookup_value_id === 'cancelled') {
    return {
      locked: true,
      reason: 'This case was withdrawn and is kept as the record of that decision.'
    };
  }
  return { locked: false, reason: '' };
}

export function getSpecialCaseReferenceSummary(caseId: number): string | null {
  const parts: string[] = [];
  pushCount(parts, appraisalsStore.value.filter((a) => a.performance_special_case_id === caseId).length, 'appraisal');
  return joinParts(parts);
}

/** A granted window authorises late evaluations, so it can no longer be changed or deleted. */
export function getExtensionRequestLockInfo(requestId: number): LockCheckResult {
  const record = extensionRequestsStore.value.find((r) => r.id === requestId);
  if (record && isExtensionGranted(record)) {
    return {
      locked: true,
      reason: 'This extension is granted and authorises late evaluations, so it cannot be changed or deleted.'
    };
  }
  return { locked: false, reason: '' };
}

export function getExtensionRequestReferenceSummary(requestId: number): string | null {
  const parts: string[] = [];
  pushCount(parts, appraisalsStore.value.filter((a) => a.evaluation_extension_request_id === requestId).length, 'appraisal');
  pushCount(
    parts,
    scorecardEvaluationsStore.value.filter((e) => e.evaluation_extension_request_id === requestId).length,
    'scorecard evaluation'
  );
  return joinParts(parts);
}

/** Why a record cannot be deleted (its lock and everything pointing at it); `null` when it is free to delete. */
export function getSpecialCaseDeleteBlocker(caseId: number): string | null {
  const reasons = [getSpecialCaseLockInfo(caseId).reason, getSpecialCaseReferenceSummary(caseId)].filter(Boolean);
  return reasons.length > 0 ? reasons.join(' ') : null;
}

export function getExtensionRequestDeleteBlocker(requestId: number): string | null {
  const reasons = [getExtensionRequestLockInfo(requestId).reason, getExtensionRequestReferenceSummary(requestId)].filter(Boolean);
  return reasons.length > 0 ? reasons.join(' ') : null;
}

/** Upstream: special cases and extension requests registered against one performance period. */
// ─── Scorecard Evaluations (`#14.8`) ─────────────────────────────────────────
// Downstream in this app: `AppraisalComponent.scorecard_evaluation_id` (a person's own measured
// plan result, or the unit result a leader is rated on). The schema also points annual summaries
// and appeals at an evaluation, but those stores carry no such column here yet.

/** A verified or approved result is signed, and an imported one is a read-only copy. */
export function getScorecardEvaluationLockInfo(evaluationId: number): LockCheckResult {
  const record = scorecardEvaluationsStore.value.find((e) => e.id === evaluationId);
  if (record?.legacy_import_batch_id) {
    return { locked: true, reason: 'This evaluation was imported from a spreadsheet batch and is a read-only record.' };
  }
  if (record?.evaluation_state_lookup_value_id === 'verified') {
    return { locked: true, reason: 'This evaluation is verified by the unit head. Reopen it before changing or deleting it.' };
  }
  if (record?.evaluation_state_lookup_value_id === 'approved') {
    return { locked: true, reason: 'This evaluation is approved and its result is sealed. Reopen it before changing or deleting it.' };
  }
  return { locked: false, reason: '' };
}

export function getScorecardEvaluationReferenceSummary(evaluationId: number): string | null {
  const parts: string[] = [];
  const appraisalIds = new Set(
    appraisalComponentsStore.value.filter((c) => c.scorecard_evaluation_id === evaluationId && c.state === 'active').map((c) => c.appraisal_id)
  );
  pushCount(parts, appraisalIds.size, 'appraisal');
  return joinParts(parts);
}

/** Why an evaluation cannot be deleted (lock and/or referrers), or `null` when it is free. */
export function getScorecardEvaluationDeleteBlocker(evaluationId: number): string | null {
  const reasons = [getScorecardEvaluationLockInfo(evaluationId).reason, getScorecardEvaluationReferenceSummary(evaluationId)].filter(Boolean);
  return reasons.length > 0 ? reasons.join(' ') : null;
}

/** Upstream guard: evaluations written for one scorecard. */
export function getScorecardEvaluationSummaryForScorecard(scorecardId: number): string | null {
  const parts: string[] = [];
  pushCount(parts, scorecardEvaluationsStore.value.filter((e) => e.scorecard_id === scorecardId).length, 'scorecard evaluation');
  pushCount(parts, appraisalsStore.value.filter((a) => a.scorecard_id === scorecardId).length, 'appraisal');
  return joinParts(parts);
}

export function getPeriodExceptionReferenceSummary(periodId: number): string | null {
  const parts: string[] = [];
  pushCount(parts, specialCasesStore.value.filter((c) => c.performance_period_id === periodId).length, 'special case');
  pushCount(parts, extensionRequestsStore.value.filter((r) => r.performance_period_id === periodId).length, 'extension request');
  pushCount(parts, scorecardEvaluationsStore.value.filter((e) => e.performance_period_id === periodId).length, 'scorecard evaluation');
  pushCount(parts, calibrationsStore.value.filter((c) => c.performance_period_id === periodId).length, 'calibration session');
  pushCount(parts, appraisalsStore.value.filter((a) => a.performance_period_id === periodId).length, 'appraisal');
  pushCount(parts, annualSummariesStore.value.filter((s) => s.performance_period_id === periodId).length, 'annual summary', 'annual summaries');
  return joinParts(parts);
}

// ─── Appraisals (`#14.8`) ────────────────────────────────────────────────────
// Downstream: a calibration session that moved its score, a later appraisal that carries its
// result forward, and the annual summary of the year its period belongs to.

/** A signed or completed appraisal is filed; an imported one is a read-only copy. */
export function getAppraisalLockInfo(appraisalId: number): LockCheckResult {
  const record = appraisalsStore.value.find((a) => a.id === appraisalId);
  if (record?.legacy_import_batch_id) {
    return { locked: true, reason: 'This appraisal was imported from a spreadsheet batch and is a read-only record.' };
  }
  if (record?.appraisal_state_lookup_value_id === 'completed') {
    return { locked: true, reason: 'This appraisal is completed and filed in the employee record.' };
  }
  if (record?.appraisal_state_lookup_value_id === 'acknowledged') {
    return { locked: true, reason: 'This appraisal is signed by the employee and can no longer be changed.' };
  }
  return { locked: false, reason: '' };
}

export function getAppraisalReferenceSummary(appraisalId: number): string | null {
  const record = appraisalsStore.value.find((a) => a.id === appraisalId);
  if (!record) return null;
  const parts: string[] = [];
  pushCount(parts, record.appraisal_calibration_id && calibrationsStore.value.some((c) => c.id === record.appraisal_calibration_id) ? 1 : 0, 'calibration session');
  pushCount(parts, appraisalsStore.value.filter((a) => a.carried_from_appraisal_id === appraisalId).length, 'carried-forward appraisal');
  const parentPeriodId = performancePeriodsStore.value.find((p) => p.id === record.performance_period_id)?.parent_id ?? null;
  pushCount(
    parts,
    annualSummariesStore.value.filter((s) => s.employee_id === record.employee_id && (s.performance_period_id === parentPeriodId || s.performance_period_id === record.performance_period_id)).length,
    'annual summary',
    'annual summaries'
  );
  return joinParts(parts);
}

/** Why an appraisal cannot be deleted (lock and/or referrers), or `null` when it is free. */
export function getAppraisalDeleteBlocker(appraisalId: number): string | null {
  const reasons = [getAppraisalLockInfo(appraisalId).reason, getAppraisalReferenceSummary(appraisalId)].filter(Boolean);
  return reasons.length > 0 ? reasons.join(' ') : null;
}

// ─── Annual summaries (`#14.8`) ──────────────────────────────────────────────

/** An imported summary is a read-only copy; one signed by both parties is filed. */
export function getAnnualSummaryLockInfo(summaryId: number): LockCheckResult {
  const record = annualSummariesStore.value.find((s) => s.id === summaryId);
  if (record?.legacy_import_batch_id) {
    return { locked: true, reason: 'This annual summary was imported from a spreadsheet batch and is a read-only record.' };
  }
  if (record?.approver_signed_at && record.employee_signed_at) {
    return { locked: true, reason: 'This annual summary is signed by the approver and the employee and is filed in the employee record.' };
  }
  return { locked: false, reason: '' };
}

/** Why an annual summary cannot be deleted, or `null` when it is free. */
export function getAnnualSummaryDeleteBlocker(summaryId: number): string | null {
  return getAnnualSummaryLockInfo(summaryId).reason || null;
}

// ─── Calibration sessions (`#14.8`) ──────────────────────────────────────────
// Downstream: `Appraisal.appraisal_calibration_id` (a score moved in the session).

/** An approved or released session is frozen. */
export function getCalibrationLockInfo(calibrationId: number): LockCheckResult {
  const record = calibrationsStore.value.find((c) => c.id === calibrationId);
  if (record?.released_at) {
    return { locked: true, reason: 'This session is released and its distribution is frozen.' };
  }
  if (record?.calibration_state_lookup_value_id === 'approved') {
    return { locked: true, reason: 'This session is approved and its distribution is frozen.' };
  }
  return { locked: false, reason: '' };
}

export function getCalibrationReferenceSummary(calibrationId: number): string | null {
  const parts: string[] = [];
  pushCount(parts, appraisalsStore.value.filter((a) => a.appraisal_calibration_id === calibrationId).length, 'calibrated appraisal');
  return joinParts(parts);
}

/** Why a session cannot be deleted (lock and/or referrers), or `null` when it is free. */
export function getCalibrationDeleteBlocker(calibrationId: number): string | null {
  const reasons = [getCalibrationLockInfo(calibrationId).reason, getCalibrationReferenceSummary(calibrationId)].filter(Boolean);
  return reasons.length > 0 ? reasons.join(' ') : null;
}

// ─── Lock maps ───────────────────────────────────────────────────────────────

export function getScaleLockMap(): Record<number, LockCheckResult> {
  const out: Record<number, LockCheckResult> = {};
  for (const s of ratingScalesStore.value) {
    out[s.id] = getRatingScaleLockInfo(s.id);
  }
  return out;
}

export function getLevelSetLockMap(): Record<number, LockCheckResult> {
  const out: Record<number, LockCheckResult> = {};
  for (const s of ratingLevelSetsStore.value) {
    out[s.id] = getRatingLevelSetLockInfo(s);
  }
  return out;
}
