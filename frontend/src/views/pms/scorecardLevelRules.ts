import { getPeriodFramework } from './performancePeriodData';
import { frameworksStore, scorecardLevelsStore } from './d1/pmsFrameworkData';
import {
  getPeriodRefById,
  getScorecardMeasures,
  getScorecardObjectives,
  getScorecardPerspectives,
  isScorecardEditable,
  scorecardObjectivesStore,
  scorecardPerspectivesStore,
  scorecardsStore,
  type ScorecardObjectiveRecord,
  type ScorecardRecord,
  type ScorecardState
} from './scorecardData';
import { weightRulesFor } from './scorecardWeights';

// ─── Mandatory objectives ────────────────────────────────────────────────────

/** A plan sets rules for its level only once it is approved, so a draft cannot by mistake. */
const IN_EFFECT: ScorecardState[] = ['approved', 'agreed', 'locked', 'in_progress', 'evaluated'];

export const sameObjectiveName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

const cardsOnLevel = (periodId: number, levelId: number) =>
  scorecardsStore.value.filter(
    (s) => s.state === 'active' && s.performance_period_id === periodId && s.scorecard_level_id === levelId
  );

/** Objectives every scorecard at this level must have in this period, one per name. */
export function requiredObjectives(periodId: number, levelId: number): ScorecardObjectiveRecord[] {
  const found: ScorecardObjectiveRecord[] = [];
  cardsOnLevel(periodId, levelId)
    .filter((s) => IN_EFFECT.includes(s.scorecard_state))
    .flatMap((s) => getScorecardObjectives(s.id))
    .filter((o) => o.is_mandatory)
    .sort((a, b) => a.id - b.id)
    .forEach((o) => {
      if (!found.some((x) => sameObjectiveName(x.name, o.name))) found.push(o);
    });
  return found;
}

/** Measures link to objectives by code, so a copy keeps its code only when it is free. */
export function freeObjectiveCode(code: string, taken: string[]): string {
  if (code && !taken.includes(code)) return code;
  let n = 1;
  while (taken.includes(`OBJ-${n}`)) n += 1;
  return `OBJ-${n}`;
}

/** The framework perspective a saved objective sits under. */
export const perspectiveIdOf = (o: ScorecardObjectiveRecord): number | null =>
  scorecardPerspectivesStore.value.find((p) => p.id === o.scorecard_perspective_id)?.perspective_id ?? null;

/**
 * Adds an approved plan's mandatory objectives to the drafts and returned plans at its level.
 * Plans already submitted or in effect are left alone and listed as behind.
 */
export function shareMandatoryObjectives(card: ScorecardRecord) {
  const mandatory = getScorecardObjectives(card.id).filter((o) => o.is_mandatory);
  const added: ScorecardRecord[] = [];
  const behind: ScorecardRecord[] = [];
  cardsOnLevel(card.performance_period_id, card.scorecard_level_id)
    .filter((s) => s.id !== card.id && !['cancelled', 'closed'].includes(s.scorecard_state))
    .forEach((other) => {
      const own = getScorecardObjectives(other.id);
      const missing = mandatory.filter((o) => !own.some((x) => sameObjectiveName(x.name, o.name)));
      if (!missing.length) return;
      if (!isScorecardEditable(other.scorecard_state)) {
        behind.push(other);
        return;
      }
      const codes = own.map((o) => o.code);
      missing.forEach((o, i) => {
        const code = freeObjectiveCode(o.code, codes);
        codes.push(code);
        const perspectiveId = perspectiveIdOf(o);
        scorecardObjectivesStore.value.push({
          ...o,
          id: Math.max(0, ...scorecardObjectivesStore.value.map((x) => x.id)) + 1,
          scorecard_id: other.id,
          scorecard_perspective_id:
            getScorecardPerspectives(other.id).find((p) => p.perspective_id === perspectiveId)?.id ?? null,
          parent_id: null,
          code,
          // Each scorecard sets its own weight
          weight_percent: 0,
          absolute_weight_percent: 0,
          realignment_required: false,
          realignment_note: null,
          order: own.length + i + 1
        });
      });
      added.push(other);
    });
  return { added, behind };
}

// ─── Minimum and maximum ─────────────────────────────────────────────────────

export interface CountLimit {
  /** Blocks Submit. */
  min: number;
  /** A guide only: going over warns and never blocks. */
  max: number | null;
}

export interface LevelLimits {
  objectives: CountLimit;
  measures: CountLimit;
}

/** A level's own limit wins; an empty one uses the framework's. */
export function levelLimits(frameworkId: number, levelId?: number | null): LevelLimits {
  const fw = frameworksStore.find((f) => f.id === getPeriodFramework(frameworkId).id);
  const level = scorecardLevelsStore.find((l) => l.id === levelId);
  return {
    objectives: {
      min: Math.max(1, level?.min_objectives ?? fw?.min_objectives ?? 1),
      max: level?.max_objectives ?? fw?.max_objectives ?? null
    },
    measures: {
      min: Math.max(1, level?.min_measures ?? fw?.min_measures ?? 1),
      max: level?.max_measures ?? fw?.max_measures ?? null
    }
  };
}

const plural = (n: number, noun: string) => `${n} ${n === 1 ? noun : `${noun}s`}`;

export const minimumText = (count: number, limit: CountLimit, noun: string): string =>
  count < limit.min ? `This level needs at least ${plural(limit.min, noun)}. ${count} added.` : '';

export const maximumText = (count: number, limit: CountLimit, noun: string): string =>
  limit.max !== null && count > limit.max
    ? `This level suggests ${plural(limit.max, noun)} at most. ${count} added. You can still submit.`
    : '';

/** What the level still needs before a saved plan can be submitted. */
export function levelProblems(card: ScorecardRecord): string[] {
  const frameworkId = getPeriodRefById(card.performance_period_id)?.performance_framework_id ?? 1;
  const limits = levelLimits(frameworkId, card.scorecard_level_id);
  const objectives = getScorecardObjectives(card.id);
  const problems = [
    minimumText(objectives.length, limits.objectives, 'objective'),
    minimumText(getScorecardMeasures(card.id).length, limits.measures, 'measure')
  ];
  requiredObjectives(card.performance_period_id, card.scorecard_level_id).forEach((o) => {
    const own = objectives.find((x) => sameObjectiveName(x.name, o.name));
    if (!own) problems.push(`Add ${o.name}. Every scorecard at this level has it.`);
    else if (weightRulesFor(frameworkId).on && !own.weight_percent) problems.push(`Set a weight for ${o.name}.`);
  });
  return problems.filter(Boolean);
}
