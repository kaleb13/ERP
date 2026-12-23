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

// ═════════════════════════════════════════════════════════════════════════════
// CROSS-TABLE REFERENCE & VERSION-LOCK GUARDS (`PMS/hr_pms-v9.sql` §14.1)
// Centralizes cross-store FK usage and framework-version lock checks without
// introducing circular imports between leaf data stores.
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

/**
 * Checks whether a `RatingScale` is referenced by active `AchievementBand` rows
 * (via its `RatingScalePoint`s) or `EvaluationCriteriaSet` rows, and whether any
 * of those referencing records belong to a locked `PerformanceFramework` version.
 */
export function getRatingScaleLockInfo(scaleId: number): LockCheckResult {
  const scalePointIds = new Set(
    ratingScalePointsStore.value
      .filter((p) => p.rating_scale_id === scaleId)
      .map((p) => p.id)
  );

  // 1. Referenced by AchievementBand on a locked PerformanceFramework version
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

  // 2. Referenced by a locked EvaluationCriteriaSet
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

  const parts: string[] = [];
  if (matchingBands.length > 0) {
    parts.push(`${matchingBands.length} achievement band${matchingBands.length === 1 ? '' : 's'}`);
  }
  if (matchingCriteriaSets.length > 0) {
    const codes = matchingCriteriaSets.slice(0, 2).map((s) => s.code).join(', ');
    parts.push(
      `criteria set${matchingCriteriaSets.length === 1 ? '' : 's'} (${codes}${matchingCriteriaSets.length > 2 ? '…' : ''})`
    );
  }

  return {
    referenced: parts.length > 0,
    summary: parts.length > 0 ? `Referenced by ${parts.join(' and ')}.` : '',
    usedByAchievementBands: matchingBands.length > 0,
    usedByCriteriaSets: matchingCriteriaSets.length > 0
  };
}

/**
 * Validates whether changing `RatingScale.use_lookup_value_id` is safe given existing references
 * (`hr_pms-v9.sql` L382: `keeps a scale out of the wrong picker`).
 */
export function validateRatingScaleUseChange(
  scaleId: number,
  nextUse: RatingScaleUse
): string | null {
  const refInfo = getRatingScaleReferenceInfo(scaleId);
  if (refInfo.usedByAchievementBands && nextUse !== 'achievement_level') {
    return 'Cannot change Use away from Achievement Level while Achievement Bands reference this scale.';
  }
  if (
    refInfo.usedByCriteriaSets &&
    nextUse !== 'criterion' &&
    nextUse !== 'survey'
  ) {
    return 'Cannot change Use to a non-criteria/survey type while Criteria Sets reference this scale.';
  }
  return null;
}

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

export function getRatingLevelSetReferenceSummary(setId: number): string | null {
  const bandIds = new Set(
    ratingLevelsStore.value
      .filter((l) => l.rating_level_set_id === setId)
      .map((l) => l.id)
  );
  const schemes = evaluationSchemesStore.value.filter(
    (s) => s.rating_level_set_id === setId
  );
  const consequences = consequenceRulesStore.value.filter((r) =>
    bandIds.has(r.rating_level_id)
  );
  const topRules = topPerformerRulesStore.value.filter(
    (r) => r.min_rating_level_id !== null && bandIds.has(r.min_rating_level_id)
  );

  const parts: string[] = [];
  if (schemes.length > 0) parts.push(`${schemes.length} evaluation scheme${schemes.length === 1 ? '' : 's'}`);
  if (consequences.length > 0) parts.push(`${consequences.length} consequence rule${consequences.length === 1 ? '' : 's'}`);
  if (topRules.length > 0) parts.push(`${topRules.length} top-performer rule${topRules.length === 1 ? '' : 's'}`);
  return parts.length > 0 ? `Referenced by ${parts.join(', ')}.` : null;
}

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

  // Check indirect use by any active component of a locked EvaluationScheme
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

export function getCriteriaSetReferenceSummary(setId: number): string | null {
  const schemeIds = new Set(
    evaluationSchemeComponentsStore.value
      .filter((c) => c.evaluation_criteria_set_id === setId)
      .map((c) => c.evaluation_scheme_id)
  );
  if (schemeIds.size === 0) return null;
  const names = evaluationSchemesStore.value
    .filter((s) => schemeIds.has(s.id))
    .map((s) => s.code);
  return `Referenced by evaluation scheme${names.length === 1 ? '' : 's'} (${names.join(', ')}).`;
}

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

