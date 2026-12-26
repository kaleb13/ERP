import { getPeriodFramework } from './performancePeriodData';
import {
  getPeriodRefById,
  getScorecardMeasures,
  getScorecardObjectives,
  getScorecardTotalWeight,
  scorecardsStore
} from './scorecardData';

/** How a framework makes weights add up. */
export interface WeightRules {
  /** False: every objective and measure counts equally, so nobody enters weights. */
  on: boolean;
  /** share_of_parent: each group totals 100. share_of_total: a group totals its parent's points. */
  mode: 'share_of_parent' | 'share_of_total';
  total: number;
}

type Weight = number | string | null | undefined;

export interface WeighedObjective {
  key: string;
  parent: string | null;
  name: string;
  weight: Weight;
}

/** Leave out bonus measures and components: they sit outside the total. */
export interface WeighedMeasure {
  objective: string;
  weight: Weight;
}

export interface WeightGap {
  kind: 'objectives' | 'children' | 'measures';
  /** The objective whose group is off; null for the top level. */
  objective: string | null;
  name: string;
  total: number;
  expected: number;
}

export const sumWeights = (rows: Array<{ weight: Weight }>): number =>
  Number(rows.reduce((sum, r) => sum + (Number(r.weight) || 0), 0).toFixed(2));

const differs = (a: number, b: number) => Math.abs(a - b) > 0.01;

export function weightRulesFor(frameworkId?: number | null): WeightRules {
  const fw = getPeriodFramework(frameworkId);
  return { on: fw.uses_weights, mode: fw.weight_mode_value, total: fw.weight_total };
}

/** Every group of objectives or measures whose weights do not add up. Empty groups are skipped. */
export function findWeightGaps(
  rules: WeightRules,
  objectives: WeighedObjective[],
  measures: WeighedMeasure[]
): WeightGap[] {
  if (!rules.on) return [];
  const gaps: WeightGap[] = [];
  const check = (
    kind: WeightGap['kind'],
    objective: WeighedObjective | null,
    rows: Array<{ weight: Weight }>,
    expected: number
  ) => {
    const total = sumWeights(rows);
    if (rows.length && differs(total, expected)) {
      gaps.push({ kind, objective: objective?.key ?? null, name: objective?.name ?? '', total, expected });
    }
  };
  check('objectives', null, objectives.filter((o) => o.parent === null), rules.total);
  objectives.forEach((o) => {
    const children = objectives.filter((x) => x.parent === o.key);
    const own = measures.filter((m) => m.objective === o.key);
    if (rules.mode === 'share_of_total') {
      check(children.length ? 'children' : 'measures', o, [...children, ...own], Number(o.weight) || 0);
      return;
    }
    check('children', o, children, 100);
    check('measures', o, own, 100);
  });
  return gaps;
}

export function describeWeightGap(gap: WeightGap): string {
  const what =
    gap.kind === 'objectives'
      ? 'Objective weights'
      : gap.kind === 'children'
      ? `Child objectives of ${gap.name}`
      : `Measures of ${gap.name}`;
  return `${what} total ${gap.total}%, not ${gap.expected}%.`;
}

/** A row's share of the whole scorecard. */
export function absoluteWeight(
  rules: WeightRules,
  weight: Weight,
  parentAbsolute: number,
  siblings: number
): number {
  const share = !rules.on
    ? parentAbsolute / Math.max(1, siblings)
    : rules.mode === 'share_of_total'
    ? Number(weight) || 0
    : (parentAbsolute * (Number(weight) || 0)) / 100;
  return Number(share.toFixed(4));
}

export function scorecardWeightRules(scorecardId: number): WeightRules {
  const card = scorecardsStore.value.find((s) => s.id === scorecardId);
  const period = card ? getPeriodRefById(card.performance_period_id) : undefined;
  return weightRulesFor(period?.performance_framework_id);
}

export function scorecardWeightGaps(scorecardId: number): WeightGap[] {
  return findWeightGaps(
    scorecardWeightRules(scorecardId),
    getScorecardObjectives(scorecardId).map((o) => ({
      key: String(o.id),
      parent: o.parent_id === null ? null : String(o.parent_id),
      name: o.name,
      weight: o.weight_percent
    })),
    getScorecardMeasures(scorecardId)
      .filter((m) => !m.is_bonus && !m.component_of_id)
      .map((m) => ({ objective: String(m.scorecard_objective_id), weight: m.weight_percent }))
  );
}

export const scorecardWeightLabel = (scorecardId: number): string =>
  scorecardWeightRules(scorecardId).on ? `${getScorecardTotalWeight(scorecardId)}%` : 'Equal';
